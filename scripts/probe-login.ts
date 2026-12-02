// 로그인 화면 구조 확인(입력·제출 없음): 슬롯 공간에서 CMS·스타일코리안 로그인 폼 입력칸이 있는지만 본다.
// 사용: npx tsx --conditions react-server scripts/probe-login.ts
import { probeLoginForm } from "../src/server/login";
import { slotDefs } from "../src/server/slots";

async function main() {
  const space = slotDefs()[0];
  if (!space) throw new Error("슬롯 없음");
  console.log("공간:", JSON.stringify(space));
  for (const site of ["cms", "sk"] as const) {
    const r = await probeLoginForm(space, site);
    console.log(site, JSON.stringify(r));
  }
  process.exit(0);
}
void main();
