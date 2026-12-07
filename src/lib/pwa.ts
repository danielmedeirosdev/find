/** Updates do not reload open forms; the next navigation always uses the network. */
export function registerPwa() {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  void navigator.serviceWorker
    .register("/sw.js", { updateViaCache: "none" })
    .then((registration) => {
      const check = () => {
        if (document.visibilityState === "visible")
          void registration.update().catch(() => {});
      };
      document.addEventListener("visibilitychange", check);
      window.addEventListener("online", check);
    })
    .catch(() => {
      /* Installation is optional; normal online access remains available. */
    });
}
