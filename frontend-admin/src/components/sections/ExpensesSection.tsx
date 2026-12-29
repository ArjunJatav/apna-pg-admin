'use client';

import React, { useState } from 'react';
import { Plus } from 'lucide-react';
import type { SectionProps } from '@/components/sections/types';
import { ActionButton } from '@/components/ui/ActionButton';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { SelectField, TextField, toOptions } from '@/components/ui/Field';
import { Figures } from '@/components/ui/Figures';
import { FormCard } from '@/components/ui/FormCard';
import { StatusChip } from '@/components/ui/StatusChip';
import { currentMonth, formatDate, today } from '@/lib/dates';
import { newIdempotencyKey } from '@/lib/api/client';
import { formatInr } from '@/lib/formatters';
import { createExpense, updateExpense, voidExpense } from '@/services/ownerService';
import type { Expense, Property } from '@/types/console';

const CATEGORIES = [
  'Lease',
  'Electricity',
  'Water',
  'Groceries',
  'Salary',
  'Food',
  'Maintenance',
  'Internet',
  'Cleaning',
  'Utilities',
  'Other',
];

const ALL = 'all';

const toCategoryOptions = (categories: string[]) =>
  [...new Set(categories)].map(value => ({ value, label: value }));

/** What the PG spent. A wrong entry is voided, not erased, so the record stays honest. */
export function ExpensesSection({ can, data, all, save }: SectionProps): React.JSX.Element {
  const [month, setMonth] = useState(currentMonth());
  const [category, setCategory] = useState(ALL);
  const [editing, setEditing] = useState<Expense | 'new' | null>(null);
  const openProperties = all.properties.filter(p => p.status === 'active');
  const nameOf = new Map(all.properties.map(p => [p.id, p.name]));

  const expenses = data.expenses.filter(
    e => e.expenseDate.startsWith(month) && (category === ALL || e.category === category),
  );
  const byCategory = new Map<string, number>();
  for (const { status, category: name, amount } of expenses) {
    if (status === 'active') byCategory.set(name, (byCategory.get(name) ?? 0) + amount);
  }
  const total = [...byCategory.values()].reduce((sum, amount) => sum + amount, 0);

  const columns: TableColumn<Expense>[] = [
    { header: 'Date', render: e => formatDate(e.expenseDate) },
    { header: 'Property', render: e => nameOf.get(e.propertyId) },
    { header: 'Category', cellClassName: 'cell-strong', render: e => e.category },
    { header: 'Details', render: e => e.description },
    { header: 'Amount', cellClassName: 'cell-strong', render: e => formatInr(e.amount) },
    {
      header: 'Status',
      render: e => (
        <StatusChip status={e.status} label={e.status === 'active' ? 'Recorded' : 'Voided'} />
      ),
    },
  ];
  if (can.canManagePg) {
    columns.push({
      header: 'Actions',
      render: e =>
        e.status === 'active' ? (
          <div className="table-actions">
            <ActionButton onAction={() => setEditing(e)}>Edit</ActionButton>
            <ActionButton
              variant="danger"
              confirm={`Void this ${formatInr(e.amount)} expense?`}
              success="Expense voided."
              onAction={() => save(() => voidExpense(e.propertyId, e.id))}>
              Void
            </ActionButton>
          </div>
        ) : (
          '—'
        ),
    });
  }

  return (
    <>
      <div className="section-filter-bar">
        <TextField
          label="Month"
          type="month"
          value={month}
          onChange={value => setMonth(value || currentMonth())}
        />
        <SelectField
          label="Category"
          value={category}
          onChange={setCategory}
          options={[
            { value: ALL, label: 'All categories' },
            ...toCategoryOptions([...CATEGORIES, ...all.expenses.map(e => e.category)]),
          ]}
        />
      </div>
      <Figures
        items={[
          { label: 'Total', value: formatInr(total) },
          ...[...byCategory].map(([label, amount]) => ({ label, value: formatInr(amount) })),
        ]}
      />
      {editing ? (
        <ExpenseForm
          key={editing === 'new' ? 'new' : editing.id}
          expense={editing === 'new' ? null : editing}
          properties={openProperties}
          save={save}
          onClose={() => setEditing(null)}
        />
      ) : null}
      <DataTable
        title="Expenses"
        rows={expenses}
        columns={columns}
        emptyMessage="No expenses for this month."
        headerAction={
          can.canManagePg && openProperties.length ? (
            <ActionButton variant="primary" onAction={() => setEditing('new')}>
              <Plus size={13} /> Add expense
            </ActionButton>
          ) : null
        }
      />
    </>
  );
}

interface ExpenseFormProps extends Pick<SectionProps, 'save'> {
  /** Null records a new expense. */
  expense: Expense | null;
  properties: Property[];
  onClose: () => void;
}

function ExpenseForm({ expense, properties, save, onClose }: ExpenseFormProps): React.JSX.Element {
  const [propertyId, setPropertyId] = useState(expense?.propertyId ?? properties[0].id);
  const [category, setCategory] = useState(expense?.category ?? CATEGORIES[0]);
  const [title, setTitle] = useState(expense?.description ?? '');
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [expenseDate, setExpenseDate] = useState(expense?.expenseDate ?? today());
  const [key] = useState(newIdempotencyKey);

  const submit = () =>
    save(() => {
      const input = { category, title, amount: Number(amount), expenseDate };
      return expense
        ? updateExpense(expense.propertyId, expense.id, input)
        : createExpense(propertyId, input, key);
    });

  return (
    <FormCard
      title={expense ? 'Edit expense' : 'Add an expense'}
      submitLabel={expense ? 'Save changes' : 'Add expense'}
      success={expense ? 'Expense updated.' : 'Expense added.'}
      onSubmit={submit}
      onClose={onClose}>
      <div className="inline-form-grid">
        {expense ? null : (
          <SelectField
            label="Property"
            value={propertyId}
            onChange={setPropertyId}
            options={toOptions(properties)}
          />
        )}
        <SelectField
          label="Category"
          value={category}
          onChange={setCategory}
          options={toCategoryOptions([...CATEGORIES, category])}
        />
        <TextField label="Details" value={title} onChange={setTitle} minLength={2} required />
        <TextField
          label="Amount (₹)"
          type="number"
          min={1}
          value={amount}
          onChange={setAmount}
          required
        />
        <TextField
          label="Date"
          type="date"
          value={expenseDate}
          onChange={setExpenseDate}
          required
        />
      </div>
    </FormCard>
  );
}
