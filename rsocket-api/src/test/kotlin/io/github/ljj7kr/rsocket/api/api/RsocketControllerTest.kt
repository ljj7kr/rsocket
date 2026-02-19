package io.github.ljj7kr.rsocket.api.api

import org.junit.jupiter.api.Assertions.assertTrue
import org.junit.jupiter.api.Test
import org.springframework.security.oauth2.jwt.Jwt
import reactor.test.StepVerifier
import java.time.Duration
import java.time.Instant

class RsocketControllerTest {

    private val controller = RsocketController()

    @Test
    fun `JWT가 없으면 스트림은 값을 계속 발행한다`() {
        val first = controller.streamDashboard(null).blockFirst(Duration.ofSeconds(1))
        requireNotNull(first)
        assertTrue(first in 1L..9L)
    }

    @Test
    fun `JWT가 이미 만료되면 빈 스트림을 반환한다`() {
        val expiredJwt = jwt(expiresAt = Instant.now().minusSeconds(5))

        StepVerifier.create(controller.streamDashboard(expiredJwt))
            .verifyComplete()
    }

    @Test
    fun `JWT 만료가 임박하면 첫 이벤트 이후 완료된다`() {
        val shortLivedJwt = jwt(expiresAt = Instant.now().plusSeconds(2))

        StepVerifier.create(controller.streamDashboard(shortLivedJwt))
            .expectNextMatches { it in 1L..9L }
            .verifyComplete()
    }

    private fun jwt(expiresAt: Instant): Jwt {
        return Jwt.withTokenValue("test-token")
            .header("alg", "none")
            .issuedAt(expiresAt.minusSeconds(60))
            .expiresAt(expiresAt)
            .claim("aud", listOf("test-client"))
            .build()
    }
}
