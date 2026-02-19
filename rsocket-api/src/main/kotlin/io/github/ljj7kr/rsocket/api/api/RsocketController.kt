package io.github.ljj7kr.rsocket.api.api

import kotlinx.coroutines.reactor.mono
import org.slf4j.LoggerFactory
import org.springframework.messaging.handler.annotation.MessageMapping
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.stereotype.Controller
import reactor.core.publisher.Flux
import reactor.core.publisher.Mono
import java.time.Duration
import java.time.Instant
import kotlin.random.Random

@Controller
class RsocketController {
    private val log = LoggerFactory.getLogger(this::class.java)

    // 대시보드 rsocket(websocket) stream
    @MessageMapping("dashboard-stream")
    fun streamDashboard(
        @AuthenticationPrincipal jwt: Jwt?
    ): Flux<Long> {
        val aud0 = jwt?.audience?.firstOrNull() ?: "N/A"

        return Flux.defer {
            val now = Instant.now()
            val expiresAt = jwt?.expiresAt

            val stream = Flux.interval(Duration.ZERO, Duration.ofSeconds(10))
                .flatMap {
                    mono {
                            Random.nextInt(1, 10).toLong()
                    }
                }
                .doOnSubscribe {
                    log.info("[$aud0] Dashboard Stream Subscribed")
                }
                .doFinally { signal ->
                    log.info("[$aud0] Dashboard Stream Finished (signal=$signal)")
                }

            // exp 클레임이 없으면 만료 종료를 강제하지 않음
            if (expiresAt == null) {
                log.info("[$aud0] JWT exp claim is missing -> stream will not be forced to complete")
                return@defer stream
            }

            // 약간의 여유(클럭 스큐/전달지연)를 위해 1초 정도 앞당겨 종료
            val remaining = Duration.between(now, expiresAt).minusSeconds(1)

            // 이미 만료된 토큰이면 즉시 complete
            if (remaining.isZero || remaining.isNegative) {
                log.info("[$aud0] JWT already expired -> complete immediately (exp={$expiresAt}, now={$now})")
                return@defer Flux.empty()
            }

            log.info("[$aud0] JWT will expire -> stream will complete at exp (in ${remaining.seconds}s, exp=$expiresAt)")

            // remaining 이후에 스트림을 정상 종료(complete)
            stream.takeUntilOther(Mono.delay(remaining))
        }
    }
}