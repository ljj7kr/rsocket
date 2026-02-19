package io.github.ljj7kr.rsocket.api

import org.springframework.beans.factory.ObjectProvider
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.messaging.rsocket.RSocketStrategies
import org.springframework.messaging.rsocket.annotation.support.RSocketMessageHandler
import org.springframework.security.authentication.ReactiveAuthenticationManager
import org.springframework.security.config.annotation.rsocket.EnableRSocketSecurity
import org.springframework.security.config.annotation.rsocket.RSocketSecurity
import org.springframework.security.config.web.server.ServerHttpSecurity
import org.springframework.security.messaging.handler.invocation.reactive.AuthenticationPrincipalArgumentResolver
import org.springframework.security.rsocket.core.PayloadSocketAcceptorInterceptor
import org.springframework.security.web.server.SecurityWebFilterChain
import org.springframework.web.reactive.socket.server.support.WebSocketHandlerAdapter

@Configuration
@EnableRSocketSecurity
class RSocketSecurityConfig {

    @Bean
    fun webSecurityFilterChain(http: ServerHttpSecurity): SecurityWebFilterChain {
        return http
            .csrf { it.disable() }
            .httpBasic { it.disable() }
            .formLogin { it.disable() }
            .authorizeExchange { exchanges ->
                exchanges
                    .pathMatchers("/rsocket", "/rsocket/**").permitAll()
                    .anyExchange().permitAll()
            }
            .build()
    }

    // WebFlux 어댑터
    @Bean
    fun handlerAdapter(): WebSocketHandlerAdapter {
        return WebSocketHandlerAdapter()
    }

    @Bean
    fun messageHandler(strategies: RSocketStrategies): RSocketMessageHandler {
        val handler = RSocketMessageHandler()
        handler.rSocketStrategies = strategies
        // RSocket @MessageMapping 메서드에서 @AuthenticationPrincipal 사용 지원
        handler.argumentResolverConfigurer.addCustomResolver(AuthenticationPrincipalArgumentResolver())
        return handler
    }

    @Bean
    fun rsocketSecurity(
        security: RSocketSecurity,
        reactiveAuthenticationManagerProvider: ObjectProvider<ReactiveAuthenticationManager>
    ): PayloadSocketAcceptorInterceptor {
        val configuredSecurity = security
            .authorizePayload { auth ->
                auth
                    .setup().permitAll()
                    .anyRequest().permitAll()
            }

        // JWT 인프라가 존재하는 환경에서는 토큰 검증 활성화
        reactiveAuthenticationManagerProvider.getIfAvailable()?.let { manager ->
            configuredSecurity.jwt { jwt ->
                jwt.authenticationManager(manager)
            }
        }

        return configuredSecurity.build()
    }
}
