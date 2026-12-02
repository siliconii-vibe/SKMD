# SKMD — 번들메이커

CMS 세트상품을 읽어 스타일코리안 어드민에 번들을 만드는 사내 도구입니다. 번들 마진 계산 기능도 들어 있습니다.

- 화면: `docs/index.html` (GitHub Pages로 배포). 서버 PC에서 `http://127.0.0.1:4310`으로 열어도 같은 화면이 나옵니다.
- 서버: `server.js` (서버 PC에서 실행). 브라우저 작업은 서버 PC의 Aside에서 백그라운드 탭으로 하고, 작업이 끝나면 탭을 닫습니다.
- 공유: `start-share.cmd`를 실행하면 서버와 cloudflared 터널이 켜지고, `docs/server.json`의 서버 주소가 자동으로 갱신됩니다.
- 설정: `config.example.json`을 `config.json`으로 복사해서 씁니다. `config.json`에는 비밀번호와 접속 코드가 들어가므로 커밋하지 않습니다.
- 실제 등록은 사람이 버튼을 눌러야만 진행됩니다. 기본 동작은 시험 입력입니다.
