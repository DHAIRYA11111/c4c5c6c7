// Native modal dialogs occupy the browser's top layer, above payment iframes.
// Close them before handing focus to Razorpay; retain their form values for retry.
export function suspendPaymentDialogs(root = document) {
  const dialogs = [...root.querySelectorAll('dialog[open]')];
  dialogs.forEach(dialog => dialog.close());
  return () => {
    dialogs.forEach(dialog => {
      if (dialog.isConnected && !dialog.open) dialog.showModal();
    });
  };
}
