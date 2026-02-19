package io.github.ljj7kr.rsocket.api

import org.springframework.boot.autoconfigure.SpringBootApplication
import org.springframework.boot.runApplication

@SpringBootApplication
class RsocketApiApplication

fun main(args: Array<String>) {
	runApplication<RsocketApiApplication>(*args)
}
