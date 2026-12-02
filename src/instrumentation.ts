// 서버 시작 시 Aside 상태 감시를 켠다 (이후 1분마다 확인).
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { ensureHealthMonitor } = await import("./server/health");
    ensureHealthMonitor();
  }
}
