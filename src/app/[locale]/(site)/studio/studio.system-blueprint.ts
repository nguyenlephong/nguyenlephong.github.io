export type StudioFlowArchitectureNodeSpec = {
  id: string;
  /** Set on the boxes that frame other nodes. */
  kind?: "group";
  title: string;
  detail: string;
  badge: string;
  position: { x: number; y: number };
  size?: { width: number; height: number };
  compact?: boolean;
};

export type StudioFlowArchitectureEdgeSpec = {
  id: string;
  source: string;
  target: string;
  label: string;
};

export type StudioFlowArchitectureViewSpec = {
  id: string;
  title: string;
  description: string;
  notes: string[];
  nodeIds: string[];
};

export type StudioFlowArchitectureDemo = {
  defaultViewId: string;
  nodes: StudioFlowArchitectureNodeSpec[];
  edges: StudioFlowArchitectureEdgeSpec[];
  views: StudioFlowArchitectureViewSpec[];
};

type BlueprintNodeInput = {
  id: string;
  kind?: "group";
  title: string;
  detail: string;
  badge: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  compact?: boolean;
};

function node(input: BlueprintNodeInput): StudioFlowArchitectureNodeSpec {
  return {
    id: input.id,
    kind: input.kind,
    title: input.title,
    detail: input.detail,
    badge: input.badge,
    position: { x: input.x, y: input.y },
    size: input.width && input.height ? { width: input.width, height: input.height } : undefined,
    compact: input.compact
  };
}

function group(
  id: string,
  title: string,
  detail: string,
  x: number,
  y: number,
  width: number,
  height: number
): StudioFlowArchitectureNodeSpec {
  return node({ id, kind: "group", title, detail, badge: "zone", x, y, width, height });
}

const dnsNodes = [
  group("dns-zone", "DNS resolution", "Root, TLD, authoritative nameserver, resolver, and client-visible IP discovery.", -1560, -920, 900, 430),
  node({ id: "client-phone", title: "Mobile / Browser", detail: "User enters the domain and starts the request path.", badge: "client", x: -1470, y: -780, compact: true }),
  node({ id: "recursive-resolver", title: "Recursive resolver", detail: "ISP or public resolver checks cache before walking DNS.", badge: "DNS", x: -1250, y: -800, compact: true }),
  node({ id: "root-ns", title: "Root NS", detail: "Returns the TLD nameserver for .com, .org, or another suffix.", badge: "root", x: -1480, y: -620, compact: true }),
  node({ id: "tld-ns", title: "TLD NS", detail: "Points the resolver toward the authoritative nameserver.", badge: "TLD", x: -1260, y: -600, compact: true }),
  node({ id: "authoritative-ns", title: "Authoritative NS", detail: "Returns the final record, TTL, and canonical target.", badge: "ANS", x: -1035, y: -630, compact: true }),
  node({ id: "resolved-ip", title: "Resolved IP", detail: "IP, CNAME, TTL, DNSSEC state, and cacheability.", badge: "A/AAAA", x: -810, y: -785, compact: true })
];

const requestNodes = [
  group("request-zone", "Client request and edge policy", "Request metadata, security controls, CDN, API gateway, and response feedback.", -575, -920, 1180, 430),
  node({ id: "request-envelope", title: "Request envelope", detail: "Headers, request ID, idempotency key, auth token, locale, compression.", badge: "headers", x: -500, y: -790 }),
  node({ id: "cdn-edge", title: "CDN / Edge", detail: "TLS, static asset cache, WAF, bot checks, regional routing.", badge: "edge", x: -205, y: -800 }),
  node({ id: "api-gateway-blueprint", title: "API Gateway", detail: "Validation, auth handoff, rate limits, routing, metering, dedupe.", badge: "API", x: 80, y: -800 }),
  node({ id: "response-envelope", title: "Response envelope", detail: "4xx/5xx, pagination, cache headers, cookies, latency, error code.", badge: "response", x: 355, y: -790 }),
  node({ id: "security-options", title: "Security options", detail: "OAuth, WAF rules, TLS policy, CSRF, request signing, replay window.", badge: "security", x: -310, y: -610 }),
  node({ id: "observability-note", title: "Metrics tape", detail: "Response time, failed status codes, active connections, error message.", badge: "metrics", x: 260, y: -610 })
];

const runtimeNodes = [
  group("runtime-zone", "Load balancing and runtime", "Ingress routing, balancing choices, frontend servers, backend cluster, and dispatch path.", -1560, -400, 1370, 560),
  node({ id: "load-balancer", title: "Load Balancer", detail: "Round robin, weighted, least connections, hashing, health check.", badge: "LB", x: -1315, y: -225 }),
  node({ id: "frontend-servers", title: "Frontend servers", detail: "HTTP, WebSocket, SSE, short polling, stream API, live sessions.", badge: "FE", x: -1020, y: -250 }),
  node({ id: "edge-static", title: "CDN / Edge servers", detail: "Global static, ABR stream, miss handling, origin fetch, regional cache.", badge: "CDN", x: -700, y: -250 }),
  node({ id: "backend-cluster", title: "Backend cluster", detail: "Cluster of services with microservice boundaries, autoscale, CPU and memory pressure.", badge: "BE", x: -1180, y: 5 }),
  node({ id: "message-dispatcher", title: "Message Dispatcher", detail: "Routes stream chunk messages to the active frontend connection owner.", badge: "dispatch", x: -785, y: 10 }),
  node({ id: "balancing-controls", title: "Balancing checklist", detail: "Input validation, auth, throttling, whitelist, flow control, TLS termination.", badge: "ops", x: -1510, y: 0 }),
  node({ id: "server-state", title: "Connection table", detail: "User, connection object, server ownership, bandwidth, topics.", badge: "state", x: -495, y: -15 })
];

const coordinationNodes = [
  group("coordination-zone", "Coordination primitives", "ID generation, locking, concurrency, and routing metadata that keep distributed writes stable.", -1560, 250, 900, 430),
  node({ id: "distributed-id", title: "Distributed ID", detail: "UUID, Snowflake, auto increment variants, Baidu UID, Sonyflake.", badge: "ID", x: -1480, y: 405, compact: true }),
  node({ id: "resource-lock", title: "Resource locking", detail: "Redis Redlock, Chubby, Zookeeper, lease timeout, lock contention.", badge: "lock", x: -1255, y: 405, compact: true }),
  node({ id: "concurrency-note", title: "Concurrency choices", detail: "Serial, batch, optimistic, pessimistic, retry, idempotent update.", badge: "model", x: -1030, y: 405 }),
  node({ id: "metadata-table", title: "Streaming chunk metadata", detail: "Key, checksum, timestamp, server, object pointer, retry state.", badge: "table", x: -805, y: 405 })
];

const dataNodes = [
  group("data-zone-blueprint", "Databases and cache", "Primary storage, shards, replicas, cold storage, in-memory cache, and eviction policy.", -575, 210, 1180, 580),
  node({ id: "primary-db-blueprint", title: "Databases", detail: "RDBMS, column wide, document, key-value, graph, quad tree, time-series.", badge: "base", x: -500, y: 410 }),
  node({ id: "shards", title: "Shards", detail: "Range, hash, geographical, directory based, hot node hash.", badge: "shard", x: -245, y: 585, compact: true }),
  node({ id: "replicas", title: "Replicas", detail: "Quorum, hinted handoff, Merkle tree, cross-geo, read/write split.", badge: "replica", x: -25, y: 585, compact: true }),
  node({ id: "cold-storage", title: "Cold storage", detail: "Old records, consistent hashing, hash rings, archival access.", badge: "cold", x: 205, y: 410 }),
  node({ id: "memory-cache", title: "In-memory cache", detail: "Write-through, read-through, write-around, write-back.", badge: "RAM", x: 430, y: 310, compact: true }),
  node({ id: "distributed-cache", title: "Distributed cache", detail: "Cache miss/hit, disk and memory usage, eviction and invalidation.", badge: "cache", x: 430, y: 515 }),
  node({ id: "eviction-policy", title: "Eviction policy", detail: "LRU, LFU, FIFO, MRU, random, least-used, on-demand expiration.", badge: "policy", x: -500, y: 250 })
];

const mediaNodes = [
  group("media-zone", "Upload media pipeline", "Chunk upload, checksum validation, queueing, processing workers, and encoded storage.", 720, -400, 1180, 650),
  node({ id: "object-storage", title: "Object Storage", detail: "Raw S3 chunks, multipart upload, object pointer, checksum source.", badge: "S3", x: 805, y: -165 }),
  node({ id: "object-chunk-note", title: "For every chunk", detail: "Count messages, consumption rate, in-transit, waiting for ack, queue limit.", badge: "chunk", x: 1035, y: -295 }),
  node({ id: "upload-queue", title: "Message Queue", detail: "Broker, pub/sub, checksum validation, retry, backpressure.", badge: "queue", x: 1250, y: -145 }),
  node({ id: "processing-workers", title: "Processing Workers", detail: "Validate checksum, transcode, scan, compress, rate-limit, push outputs.", badge: "worker", x: 955, y: 75 }),
  node({ id: "encoded-storage", title: "Processed / Encoded Storage", detail: "Lossless or lossy encoding, object count, compression ratio, failed count.", badge: "media", x: 1525, y: 75 }),
  node({ id: "media-cost-note", title: "Processing cost", detail: "Compute time, failed count, CPU/disk use, consumed storage, object count.", badge: "cost", x: 1255, y: 105 })
];

const fanoutNodes = [
  group("fanout-zone", "Common fan-out services", "Pub/sub fan-out into notifications, search, analytics, recommendations, billing, and third-party services.", 720, 330, 1180, 460),
  node({ id: "pubsub-queue", title: "Pub / Sub Queue", detail: "Brokered topics with retry keys and consumer groups.", badge: "pubsub", x: 805, y: 475 }),
  node({ id: "notification-service", title: "Notification Service", detail: "Spam controls, stop words, dedupe, retry with idempotent key.", badge: "notify", x: 1035, y: 600, compact: true }),
  node({ id: "recommendation-service", title: "Recommendation Service", detail: "Content-based and collaborative filtering.", badge: "ML", x: 1265, y: 430, compact: true }),
  node({ id: "log-processing", title: "Log Processing", detail: "Normalize logs and publish observability streams.", badge: "logs", x: 1265, y: 555, compact: true }),
  node({ id: "search-service", title: "Search Service", detail: "Index documents and serve query traffic.", badge: "search", x: 1495, y: 430, compact: true }),
  node({ id: "analytics-service", title: "Analytics Service", detail: "Events, dashboards, cohorts, conversion, alerting.", badge: "BI", x: 1495, y: 555, compact: true }),
  node({ id: "payment-charge", title: "Payment Charge", detail: "Idempotent key, expired cards, insufficient balance, third-party bank.", badge: "pay", x: 1495, y: 680, compact: true })
];

const fullNodes: StudioFlowArchitectureNodeSpec[] = [
  ...dnsNodes,
  ...requestNodes,
  ...runtimeNodes,
  ...coordinationNodes,
  ...dataNodes,
  ...mediaNodes,
  ...fanoutNodes
];

const fullEdges: StudioFlowArchitectureEdgeSpec[] = [
  { id: "client-resolver", source: "client-phone", target: "recursive-resolver", label: "domain lookup" },
  { id: "resolver-root", source: "recursive-resolver", target: "root-ns", label: "root?" },
  { id: "root-tld", source: "root-ns", target: "tld-ns", label: "TLD NS" },
  { id: "tld-auth", source: "tld-ns", target: "authoritative-ns", label: "ANS" },
  { id: "auth-ip", source: "authoritative-ns", target: "resolved-ip", label: "12.34.56.78" },
  { id: "ip-cdn", source: "resolved-ip", target: "cdn-edge", label: "connect" },
  { id: "request-cdn", source: "request-envelope", target: "cdn-edge", label: "request" },
  { id: "cdn-gateway", source: "cdn-edge", target: "api-gateway-blueprint", label: "origin miss" },
  { id: "gateway-response", source: "api-gateway-blueprint", target: "response-envelope", label: "response" },
  { id: "security-gateway", source: "security-options", target: "api-gateway-blueprint", label: "policy" },
  { id: "gateway-metrics", source: "api-gateway-blueprint", target: "observability-note", label: "telemetry" },
  { id: "gateway-lb", source: "api-gateway-blueprint", target: "load-balancer", label: "route" },
  { id: "lb-frontend", source: "load-balancer", target: "frontend-servers", label: "healthy target" },
  { id: "frontend-edge-static", source: "frontend-servers", target: "edge-static", label: "static / stream" },
  { id: "frontend-backend", source: "frontend-servers", target: "backend-cluster", label: "API call" },
  { id: "backend-dispatcher", source: "backend-cluster", target: "message-dispatcher", label: "dispatch" },
  { id: "dispatcher-state", source: "message-dispatcher", target: "server-state", label: "connection owner" },
  { id: "backend-id", source: "backend-cluster", target: "distributed-id", label: "new id" },
  { id: "backend-lock", source: "backend-cluster", target: "resource-lock", label: "protect write" },
  { id: "backend-metadata", source: "backend-cluster", target: "metadata-table", label: "chunk row" },
  { id: "backend-primary", source: "backend-cluster", target: "primary-db-blueprint", label: "transaction" },
  { id: "primary-shards", source: "primary-db-blueprint", target: "shards", label: "partition" },
  { id: "primary-replicas", source: "primary-db-blueprint", target: "replicas", label: "replicate" },
  { id: "primary-cold", source: "primary-db-blueprint", target: "cold-storage", label: "archive" },
  { id: "backend-cache", source: "backend-cluster", target: "memory-cache", label: "hot read" },
  { id: "cache-distributed", source: "memory-cache", target: "distributed-cache", label: "invalidate" },
  { id: "metadata-object", source: "metadata-table", target: "object-storage", label: "object pointer" },
  { id: "object-queue", source: "object-storage", target: "upload-queue", label: "chunk event" },
  { id: "queue-workers", source: "upload-queue", target: "processing-workers", label: "consume" },
  { id: "workers-storage", source: "processing-workers", target: "encoded-storage", label: "processed file" },
  { id: "workers-cost", source: "processing-workers", target: "media-cost-note", label: "cost metrics" },
  { id: "encoded-pubsub", source: "encoded-storage", target: "pubsub-queue", label: "fan-out" },
  { id: "pubsub-notify", source: "pubsub-queue", target: "notification-service", label: "notify" },
  { id: "pubsub-reco", source: "pubsub-queue", target: "recommendation-service", label: "recommend" },
  { id: "pubsub-log", source: "pubsub-queue", target: "log-processing", label: "logs" },
  { id: "pubsub-search", source: "pubsub-queue", target: "search-service", label: "index" },
  { id: "pubsub-analytics", source: "pubsub-queue", target: "analytics-service", label: "events" },
  { id: "pubsub-payment", source: "pubsub-queue", target: "payment-charge", label: "charge" }
];

function view(
  id: string,
  title: string,
  description: string,
  notes: string[],
  nodeIds: string[]
): StudioFlowArchitectureViewSpec {
  return {
    id,
    title,
    description,
    notes,
    nodeIds
  };
}

const dnsIds = ["dns-zone", "client-phone", "recursive-resolver", "root-ns", "tld-ns", "authoritative-ns", "resolved-ip", "request-zone", "cdn-edge", "api-gateway-blueprint"];
const runtimeIds = ["request-zone", "api-gateway-blueprint", "security-options", "observability-note", "runtime-zone", "load-balancer", "frontend-servers", "edge-static", "backend-cluster", "message-dispatcher", "server-state", "balancing-controls"];
const storageIds = ["runtime-zone", "backend-cluster", "coordination-zone", "distributed-id", "resource-lock", "concurrency-note", "metadata-table", "data-zone-blueprint", "primary-db-blueprint", "shards", "replicas", "cold-storage", "memory-cache", "distributed-cache", "eviction-policy"];
const mediaIds = ["coordination-zone", "metadata-table", "media-zone", "object-storage", "object-chunk-note", "upload-queue", "processing-workers", "encoded-storage", "media-cost-note", "fanout-zone", "pubsub-queue", "notification-service", "recommendation-service", "log-processing", "search-service", "analytics-service", "payment-charge"];

const blueprintViews: StudioFlowArchitectureViewSpec[] = [
  view(
    "blueprint-full",
    "Full system blueprint",
    "A dense production-style map with DNS, edge policy, load balancing, backend services, cache, database, media processing, queues, and fan-out services on one React Flow canvas.",
    ["Large multi-zone canvas", "Mixed node shapes and grouped boundaries", "Animated async edges, labels, markers, minimap, controls, and fullscreen inspection"],
    fullNodes.map(({ id }) => id)
  ),
  view(
    "blueprint-dns-request",
    "DNS to request path",
    "Zoom in on how a domain lookup turns into an edge request with policy checks, request metadata, and response metadata.",
    ["DNS resolver walk", "CDN and gateway boundary", "Security and observability notes near the request path"],
    dnsIds
  ),
  view(
    "blueprint-runtime",
    "Runtime and load balancing",
    "Focus on API gateway handoff, load balancing, frontend servers, CDN edge, backend cluster, dispatcher, and connection state.",
    ["Balancing strategy as first-class diagram context", "Frontend and backend ownership visible", "Connection table and dispatcher path separated from request ingress"],
    runtimeIds
  ),
  view(
    "blueprint-storage",
    "Storage, cache, and coordination",
    "Inspect backend write stability, distributed IDs, locks, metadata, primary data, shards, replicas, cold storage, and cache policy.",
    ["Coordination primitives sit beside data storage", "Cache choices are not hidden behind the database", "Metadata table is visible as a routing artifact"],
    storageIds
  ),
  view(
    "blueprint-media-fanout",
    "Media upload and fan-out",
    "Trace raw object chunks through queue validation, workers, encoded storage, and fan-out services such as notification, search, analytics, and payment charge.",
    ["Queue-backed media processing", "Worker cost and retry signals", "Common downstream services shown as fan-out consumers"],
    mediaIds
  )
];

export const systemBlueprintDemo: StudioFlowArchitectureDemo = {
  defaultViewId: "blueprint-full",
  nodes: fullNodes,
  edges: fullEdges,
  views: blueprintViews
};
