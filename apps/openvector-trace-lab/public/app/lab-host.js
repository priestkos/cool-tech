/** Lab-only bridge: parent may post committed fixture File objects to trigger the official drop path. */
window.addEventListener("message", (event) => {
  if (event.origin !== window.location.origin) return
  if (event.source !== window.parent) return
  if (event.data?.type !== "openvector-lab-load" || !event.data.files?.length) return
  const dt = new DataTransfer()
  for (const file of event.data.files) dt.items.add(file)
  window.dispatchEvent(
    new DragEvent("drop", { bubbles: true, cancelable: true, dataTransfer: dt }),
  )
})