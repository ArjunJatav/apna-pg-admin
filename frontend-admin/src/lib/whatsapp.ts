/** Opens WhatsApp with the message ready; the person still presses send. */
export function openWhatsApp(phone: string, message: string): void {
  const digits = phone.replace(/\D/g, '').slice(-10);
  const url = `https://wa.me/91${digits}?text=${encodeURIComponent(message)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** Opens a tab for a link that the server has yet to make. */
export async function openWhenReady(getUrl: () => Promise<string>): Promise<void> {
  // Browsers block a tab that opens after a wait, so it opens now and is filled later.
  const tab = window.open('', '_blank');
  try {
    const url = await getUrl();
    if (tab) {
      tab.opener = null;
      tab.location.href = url;
    } else {
      window.location.href = url;
    }
  } catch (error) {
    tab?.close();
    throw error;
  }
}
