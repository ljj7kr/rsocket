# rsocket-client

React + Vite 기반 RSocket WebSocket 클라이언트입니다.

## 요구사항

- Node.js `22.12.0+` (`.nvmrc` 참고)
- npm

## 실행

```bash
npm install
npm run dev
```

기본 서버 연결 주소:
- `ws://localhost:8090/rsocket`
- route: `dashboard-stream`

## 빌드

```bash
npm run build
```

## 현재 동작 요약

- 연결 시 Composite Metadata에 라우팅 정보만 담아 요청
- JWT 없이도 스트림 구독 가능(서버 permitAll 설정 기준)
- 수신 메시지는 최근 20개까지 유지
- 연결 실패 시 자동 재시도, 연속 실패 임계치 도달 시 자동 재연결 중지

## JWT 사용으로 전환하려면

`src/App.jsx`의 metadata 구성에 인증 메타데이터(`message/x.rsocket.authentication.v0`)를 추가하면 됩니다.
