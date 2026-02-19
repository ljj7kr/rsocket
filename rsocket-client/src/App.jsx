import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    encodeCompositeMetadata,
    JsonSerializer,
    IdentitySerializer,
    BufferEncoders,
    RSocketClient,
} from "rsocket-core";
import RSocketWebSocketClient from "rsocket-websocket-client";
import { Buffer } from 'buffer';

// 브라우저 환경 Buffer 폴리필
window.Buffer = window.Buffer || Buffer;

// 설정 값
const RSOCKET_URL = "ws://localhost:8090/rsocket";
const ROUTE_PATH = "dashboard-stream";
const APPLICATION_JSON = "application/json";
const MIME_COMPOSITE = "message/x.rsocket.composite-metadata.v0";
const MIME_ROUTING = "message/x.rsocket.routing.v0";

const AUTO_RECONNECT_INTERVAL_MS = 10_000;
const MAX_CONSECUTIVE_FAILURES = 3;
const MAX_STREAM_ITEMS = 20;
const REQUEST_N = 2147483647;

function App() {
    // 상태 관리
    const [messages, setMessages] = useState([]);
    const [isConnected, setIsConnected] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [autoStopped, setAutoStopped] = useState(false);
    const [consecutiveFailures, setConsecutiveFailures] = useState(0);

    // Refs (상태값 stale closure 방지 및 클라이언트 관리)
    const cleanupRef = useRef(null);
    const isMountedRef = useRef(true);
    const isConnectingRef = useRef(false);

    // 라우팅 메타데이터 인코딩 함수
    const encodeRoutingMetadata = (route) => {
        const routeLength = Buffer.byteLength(route, "utf8");
        if (routeLength > 255) {
            throw new Error("Route metadata is too long (max 255 bytes)");
        }
        const buffer = Buffer.alloc(1 + routeLength);
        buffer.writeInt8(routeLength, 0);
        buffer.write(route, 1);
        return buffer;
    };

    // RSocket 연결 및 스트림 구독 함수
    const connectDashboardStream = useCallback(async () => {
        const routingMetadata = encodeRoutingMetadata(ROUTE_PATH);

        // JWT 없이 Composite Metadata 구성 (라우팅만 포함)
        const metadata = encodeCompositeMetadata([
            [MIME_ROUTING, routingMetadata],
        ]);

        const client = new RSocketClient({
            serializers: { data: JsonSerializer, metadata: IdentitySerializer },
            setup: {
                keepAlive: 60000,
                lifetime: 180000,
                dataMimeType: APPLICATION_JSON,
                metadataMimeType: MIME_COMPOSITE,
                payload: { data: undefined, metadata },
            },
            transport: new RSocketWebSocketClient(
                {
                    url: RSOCKET_URL,
                    wsCreator: (u) => {
                        const ws = new WebSocket(u);
                        ws.binaryType = "arraybuffer";
                        return ws;
                    },
                },
                BufferEncoders
            ),
            errorHandler: (err) => console.error("RSocket connection error:", err),
        });

        const socket = await client.connect();

        if (!isMountedRef.current) {
            client.close();
            return;
        }

        setIsConnected(true);
        setConsecutiveFailures(0);
        setAutoStopped(false);

        socket.requestStream({ data: undefined, metadata }).subscribe({
            onSubscribe: (sub) => sub.request(REQUEST_N),
            onNext: (payload) => {
                const { data } = payload;
                const next = data?.content ? data.content : data;

                if (isMountedRef.current && next !== undefined && next !== null) {
                    // 메시지 상태는 항상 배열로 유지
                    setMessages((prev) => [...prev, next].slice(-MAX_STREAM_ITEMS));
                }
            },
            onError: (error) => {
                console.error("Stream Error:", error);
                if (isMountedRef.current) setIsConnected(false);
            },
            onComplete: () => {
                if (isMountedRef.current) setIsConnected(false);
            },
        });

        return () => {
            try {
                client.close();
            } catch (e) {
                console.warn("Close error:", e);
            }
        };
    }, []);

    // 연결 시작 로직 (자동 재연결 포함)
    const startConnection = useCallback(async ({ resetAutoStop = false } = {}) => {
        if (isConnectingRef.current) return;

        if (resetAutoStop) {
            setAutoStopped(false);
            setConsecutiveFailures(0);
        } else if (autoStopped) {
            return;
        }

        isConnectingRef.current = true;
        setIsConnecting(true);

        // 기존 연결 정리
        if (cleanupRef.current) {
            cleanupRef.current();
            cleanupRef.current = null;
        }

        try {
            const cleanup = await connectDashboardStream();
            cleanupRef.current = cleanup;
        } catch (e) {
            console.error("Connection attempt failed:", e);
            setConsecutiveFailures((prev) => {
                const next = prev + 1;
                if (next >= MAX_CONSECUTIVE_FAILURES) setAutoStopped(true);
                return next;
            });
            setIsConnected(false);
        } finally {
            isConnectingRef.current = false;
            setIsConnecting(false);
        }
    }, [autoStopped, connectDashboardStream]);

    // 초기 마운트 시 연결
    useEffect(() => {
        isMountedRef.current = true;
        startConnection();
        return () => {
            isMountedRef.current = false;
            if (cleanupRef.current) cleanupRef.current();
        };
    }, [startConnection]);

    // 자동 재연결 타이머
    useEffect(() => {
        let timer;
        if (!isConnected && !autoStopped && !isConnecting) {
            timer = setInterval(() => {
                startConnection();
            }, AUTO_RECONNECT_INTERVAL_MS);
        }
        return () => clearInterval(timer);
    }, [isConnected, autoStopped, isConnecting, startConnection]);

    return (
        <div style={{ padding: '20px', maxWidth: '600px', margin: '0 auto', fontFamily: 'Arial' }}>
            <h2>RSocket Dashboard Stream</h2>

            <div style={{
                padding: '10px',
                borderRadius: '5px',
                backgroundColor: isConnected ? '#e6fffa' : '#fff5f5',
                border: `1px solid ${isConnected ? '#38b2ac' : '#e53e3e'}`,
                marginBottom: '20px'
            }}>
                <strong>Status:</strong> {isConnecting ? 'Connecting...' : isConnected ? 'Connected' : 'Disconnected'}
                {autoStopped && <span style={{ color: 'red' }}> (Auto-reconnect stopped)</span>}
            </div>

            <button
                onClick={() => startConnection({ resetAutoStop: true })}
                disabled={isConnecting}
                style={{ padding: '8px 16px', cursor: 'pointer' }}
            >
                Manual Reconnect
            </button>

            <div style={{ marginTop: '20px' }}>
                <h3>Received Values (Long)</h3>
                <ul style={{
                    listStyle: 'none',
                    padding: '10px',
                    backgroundColor: '#f7fafc',
                    borderRadius: '5px',
                    minHeight: '100px'
                }}>
                    {messages.length === 0 ? (
                        <li style={{ color: '#a0aec0' }}>Waiting for data...</li>
                    ) : (
                        messages.map((msg, idx) => (
                            <li key={idx} style={{ padding: '5px 0', borderBottom: '1px solid #edf2f7' }}>
                                <span style={{ color: '#718096', fontSize: '12px', marginRight: '10px' }}>
                                    {new Date().toLocaleTimeString()}
                                </span>
                                <strong>{msg}</strong>
                            </li>
                        ))
                    )}
                </ul>
            </div>
        </div>
    );
}

export default App;
