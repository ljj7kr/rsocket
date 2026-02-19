# rsocket-api

Spring Boot WebFlux 기반 RSocket 서버입니다.

## Tech Stack

- Java 17
- Kotlin 1.9.25
- Spring Boot 3.5.10
- RSocket + WebSocket transport
- Spring Security (RSocket)
- Log4j2

## 실행

```bash
./gradlew bootRun
```

기본 포트/경로:
- HTTP port: `8090`
- RSocket mapping path: `/rsocket`

## 테스트

```bash
./gradlew test
```

## 현재 보안 정책

- RSocket `setup`/`request` 모두 `permitAll`
- JWT 인프라(`ReactiveAuthenticationManager`)가 존재하면 JWT 검증 활성화
- JWT가 없어도 연결/요청은 허용

관련 설정 파일:
- `src/main/kotlin/io/github/ljj7kr/rsocket/api/RSocketSecurityConfig.kt`

## 로그 설정

- Log4j2 설정: `src/main/resources/log4j2.xml`
- Spring 로깅 레벨: `src/main/resources/application.yaml`

주의:
- 현재 `org.springframework.security.rsocket=TRACE`, `io.rsocket=DEBUG`로 로그가 매우 상세합니다.
- 운영 환경에서는 `INFO` 또는 `WARN`으로 낮추는 것을 권장합니다.
