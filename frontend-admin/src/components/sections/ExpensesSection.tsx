'use client';

import React, { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { DataTable, type TableColumn } from '@/components/ui/DataTable';
import { GlassCard } from '@/components/ui/GlassCard';
import { StatusChip } from '@/components/ui/StatusChip';
import type { NewExpenseInput, UpdateExpenseInput } from '@/domain/adminReducer';
import type { RoleCapabilities } from '@/domain/permissions';
import { formatInr } from '@/lib/formatters';
import type { AdminExpense, AdminProperty } from '@/types/admin';

const EXPENSE_CATEGORIES = [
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
] as const;

interface ExpensesSectionProps {
  expenses: AdminExpense[];
  properties: AdminProperty[];
  capabilities: RoleCapabilities;
  onAddExpense: (payload: NewExpenseInput) => void | Promise<boolean>;
  onUpdateExpense: (payload: UpdateExpenseInput) => void | Promise<boolean>;
  onVoidExpense: (id: string) => void | Promise<boolean>;
}

/** Records property expenses and preserves corrections as auditable voids. */
export function ExpensesSection({
  expenses,
  properties,
  capabilities,
  onAddExpense,
  onUpdateExpense,
  onVoidExpense,
}: ExpensesSectionProps): React.JSX.Element {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [propertyId, setPropertyId] = useState(properties[0]?.id ?? '');
  const [category, setCategory] = useState<string>(EXPENSE_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [voidConfirmationId, setVoidConfirmationId] = useState('');
  const [monthFilter, setMonthFilter] = useState(new Date().toISOString().slice(0, 7));
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [recurring, setRecurring] = useState(false);
  const [recurringConfirmed, setRecurringConfirmed] = useState(false);
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [vendor, setVendor] = useState('');

  function resetForm() {
    setFormOpen(false);
    setEditingId('');
    setDescription('');
    setAmount('');
    setExpenseDate(new Date().toISOString().slice(0, 10));
    setCategory(EXPENSE_CATEGORIES[0]);
    setPropertyId(properties[0]?.id ?? '');
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (recurring && !recurringConfirmed) {
      if (!window.confirm('Add this as a recurring monthly expense?')) return;
      setRecurringConfirmed(true);
    }
    const parsedAmount = Number(amount);
    if (!propertyId || !category || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return;
    }

    const values = {
      propertyId,
      category,
      description: description.trim(),
      amount: parsedAmount,
      expenseDate,
    };
    const saved = editingId
      ? await onUpdateExpense({ ...values, id: editingId })
      : await onAddExpense(values);
    if (saved !== false) resetForm();
  }

  function startEditing(expense: AdminExpense) {
    setEditingId(expense.id);
    setPropertyId(expense.propertyId);
    setCategory(expense.category);
    setDescription(expense.description);
    setAmount(String(expense.amount));
    setExpenseDate(expense.expenseDate);
    setFormOpen(true);
  }

  async function confirmVoid(id: string) {
    const saved = await onVoidExpense(id);
    if (saved !== false) setVoidConfirmationId('');
  }

  const propertyNameById = new Map(properties.map(property => [property.id, property.name]));
  const activeExpenses = expenses.filter(expense =>
    expense.status === 'active'
    && expense.expenseDate.startsWith(monthFilter)
    && (categoryFilter === 'All' || expense.category === categoryFilter));
  const expenseTotal = activeExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const filteredExpenses = expenses.filter(expense =>
    expense.expenseDate.startsWith(monthFilter)
    && (categoryFilter === 'All' || expense.category === categoryFilter));
  const columns: Array<TableColumn<AdminExpense>> = [
    {
      key: 'property',
      header: 'Property',
      render: expense => propertyNameById.get(expense.propertyId) ?? 'Property',
    },
    { key: 'date', header: 'Date', render: expense => expense.expenseDate },
    { key: 'category', header: 'Category', cellClassName: 'cell-strong', render: expense => expense.category },
    {
      key: 'description',
      header: 'Description',
      render: expense => expense.description || '—',
    },
    { key: 'amount', header: 'Amount', cellClassName: 'cell-strong', render: expense => formatInr(expense.amount) },
    {
      key: 'status',
      header: 'Status',
      render: expense => (
        <StatusChip
          status={expense.status === 'active' ? 'paid' : 'overdue'}
          label={expense.status === 'active' ? 'Recorded' : 'Voided'}
        />
      ),
    },
    ...(capabilities.canManageExpenses
      ? [
          {
            key: 'actions',
            header: 'Actions',
            render: (expense: AdminExpense) =>
              expense.status === 'active' ? (
                <div className="table-actions">
                  <button
                    type="button"
                    className="glass-pill action-btn-sm"
                    onClick={() => startEditing(expense)}>
                    Edit
                  </button>
                  {voidConfirmationId === expense.id ? (
                    <>
                      <button
                        type="button"
                        className="primary-btn action-btn-sm"
                        onClick={() => void confirmVoid(expense.id)}>
                        Confirm void
                      </button>
                      <button
                        type="button"
                        className="glass-pill action-btn-sm"
                        onClick={() => setVoidConfirmationId('')}>
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="glass-pill action-btn-sm"
                      onClick={() => setVoidConfirmationId(expense.id)}>
                      Void
                    </button>
                  )}
                </div>
              ) : (
                <span className="cell-muted">
                  {expense.voidedBy ? `Voided by ${expense.voidedBy}` : 'Read-only record'}
                </span>
              ),
          } satisfies TableColumn<AdminExpense>,
        ]
      : []),
  ];

  if (!properties.length) {
    return (
      <GlassCard className="glass-table-wrap">
        <h2 className="section-title">Expenses</h2>
        <p className="cell-muted">Add a property before recording expenses.</p>
      </GlassCard>
    );
  }

  return (
    <>
      <div className="billing-summary-grid expense-summary-grid">
        <div><span>Expenses</span><strong>{formatInr(expenseTotal)}</strong></div>
        <div><span>Categories</span><strong>{new Set(activeExpenses.map(expense => expense.category)).size}</strong></div>
      </div>
      <div className="section-filter-bar" aria-label="Expense filters">
        <input
          className="glass-input"
          type="month"
          aria-label="Expense month"
          value={monthFilter}
          onChange={event => setMonthFilter(event.target.value)}
        />
        <select
          className="glass-input"
          aria-label="Expense category"
          value={categoryFilter}
          onChange={event => setCategoryFilter(event.target.value)}>
          <option value="All">All categories</option>
          {[...new Set([...EXPENSE_CATEGORIES, ...expenses.map(expense => expense.category)])].map(item => (
            <option key={item} value={item}>{item}</option>
          ))}
        </select>
      </div>
      {formOpen && capabilities.canManageExpenses ? (
        <GlassCard className="inline-form-card">
          <div className="table-header-row">
            <h2 className="section-title">{editingId ? 'Edit Expense' : 'Record Expense'}</h2>
            <button
              type="button"
              className="glass-pill action-btn-sm"
              aria-label="Close expense form"
              onClick={resetForm}>
              <X size={13} />
            </button>
          </div>
          <form className="auth-form" onSubmit={handleSubmit}>
            <div className="inline-form-grid">
              <div className="field-group">
                <label className="field-label" htmlFor="expense-property">Property</label>
                <select
                  id="expense-property"
                  className="glass-input"
                  value={propertyId}
                  onChange={event => setPropertyId(event.target.value)}
                  required>
                  {properties.map(property => (
                    <option key={property.id} value={property.id}>{property.name}</option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="expense-category">Category</label>
                <select
                  id="expense-category"
                  className="glass-input"
                  value={category}
                  onChange={event => setCategory(event.target.value)}
                  required>
                  {[...new Set([...EXPENSE_CATEGORIES, category])].map(item => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="expense-date">Date</label>
                <input
                  id="expense-date"
                  className="glass-input"
                  type="date"
                  value={expenseDate}
                  onChange={event => setExpenseDate(event.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="expense-amount">Amount (INR)</label>
                <input
                  id="expense-amount"
                  className="glass-input"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={amount}
                  onChange={event => setAmount(event.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="expense-payment">Payment mode</label>
                <select id="expense-payment" className="glass-input" value={paymentMode}
                  onChange={event => setPaymentMode(event.target.value)}>
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank">Bank</option>
                </select>
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="expense-vendor">Vendor</label>
                <input id="expense-vendor" className="glass-input" value={vendor}
                  onChange={event => setVendor(event.target.value)} />
              </div>
              <label className="inventory-checkbox">
                <input type="checkbox" checked={recurring}
                  onChange={event => {
                    setRecurring(event.target.checked);
                    setRecurringConfirmed(false);
                  }} />
                Recurring monthly
              </label>
              <div className="field-group">
                <label className="field-label" htmlFor="expense-photo">Bill photo</label>
                <input id="expense-photo" type="file" className="glass-input" accept="image/*,.pdf" />
              </div>
            </div>
            <div className="field-group">
              <label className="field-label" htmlFor="expense-description">Description</label>
              <textarea
                id="expense-description"
                className="glass-input"
                rows={3}
                value={description}
                onChange={event => setDescription(event.target.value)}
                placeholder="Add a note or bill reference"
              />
            </div>
            <div className="inline-form-actions">
              <button type="submit" className="primary-btn action-btn-sm">
                {editingId ? 'Save changes' : 'Record expense'}
              </button>
            </div>
          </form>
        </GlassCard>
      ) : null}
      <GlassCard className="overview-section-card">
        <div className="table-header-row">
          <h2 className="section-title">Expense breakdown</h2>
          <span className="cell-muted">Selected month</span>
        </div>
        <div className="overview-secondary-grid">
          {[...new Set(filteredExpenses.map(expense => expense.category))].map(item => (
            <div key={item}>
              <span>{item}</span>
              <strong>{formatInr(filteredExpenses
                .filter(expense => expense.category === item)
                .reduce((sum, expense) => sum + expense.amount, 0))}</strong>
            </div>
          ))}
        </div>
        {filteredExpenses.length === 0 ? (
          <p className="cell-muted">No expenses to chart for this month.</p>
        ) : null}
      </GlassCard>
      <GlassCard className="overview-section-card">
        <h2 className="section-title">6 month expense trend</h2>
        <div className="overview-chart" role="img" aria-label="Six month expense trend">
          {Array.from({ length: 6 }, (_, index) => {
            const date = new Date();
            date.setMonth(date.getMonth() - (5 - index));
            const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            const total = expenses
              .filter(expense => expense.status === 'active' && expense.expenseDate.startsWith(key))
              .reduce((sum, expense) => sum + expense.amount, 0);
            const max = Math.max(1, ...Array.from({ length: 6 }, (_, monthIndex) => {
              const monthDate = new Date();
              monthDate.setMonth(monthDate.getMonth() - (5 - monthIndex));
              const monthKey = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, '0')}`;
              return expenses
                .filter(expense => expense.status === 'active' && expense.expenseDate.startsWith(monthKey))
                .reduce((sum, expense) => sum + expense.amount, 0);
            }));
            return (
              <div className="overview-chart-column" key={key}>
                <div className="overview-chart-bars">
                  <span className="overview-chart-bar expense"
                    style={{ height: `${(total / max) * 100}%` }} title={formatInr(total)} />
                </div>
                <span>{date.toLocaleDateString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' })}</span>
              </div>
            );
          })}
        </div>
      </GlassCard>
      <DataTable
        title="Property Expenses"
        rows={filteredExpenses}
        columns={columns}
        getRowKey={expense => expense.id}
        headerAction={
          capabilities.canManageExpenses && !formOpen ? (
            <div className="table-actions">
              <button type="button" className="glass-pill action-btn-sm"
                onClick={() => {
                  const csv = ['Date,Property,Category,Amount,Status',
                    ...filteredExpenses.map(expense => [
                      expense.expenseDate,
                      propertyNameById.get(expense.propertyId) ?? 'Property',
                      expense.category,
                      expense.amount,
                      expense.status,
                    ].join(','))].join('\n');
                  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
                  const url = URL.createObjectURL(blob);
                  const link = document.createElement('a');
                  link.href = url;
                  link.download = `expenses-${monthFilter}.csv`;
                  link.click();
                  URL.revokeObjectURL(url);
                }}>Export Excel</button>
              <button
                type="button"
                className="primary-btn action-btn-sm btn-with-icon"
                onClick={() => {
                  resetForm();
                  setFormOpen(true);
                }}>
                <Plus size={13} />
                <span>Record expense</span>
              </button>
            </div>
          ) : null
        }
        emptyMessage="No expenses match your search."
      />
    </>
  );
}
