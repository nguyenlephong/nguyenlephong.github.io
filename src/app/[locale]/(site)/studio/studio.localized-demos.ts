import type {
  StudioFlowArchitectureDemo,
  StudioFlowArchitectureNodeSpec
} from "./studio.react-flow-system-blueprint";

type LocalizedNodeCopy = {
  title: string;
  detail: string;
};

type LocalizedViewCopy = {
  title: string;
  description: string;
  notes: string[];
};

const blueprintViewCopies: Record<string, LocalizedViewCopy> = {
  "blueprint-full": {
    title: "Bản thiết kế hệ thống đầy đủ",
    description: "Sơ đồ dày thông tin theo phong cách production, gom DNS, edge policy, load balancing, backend services, cache, database, media processing, queue và fan-out services trên một canvas React Flow.",
    notes: ["Canvas lớn gồm nhiều vùng", "Kết hợp nhiều hình dạng nút và ranh giới nhóm", "Đường bất đồng bộ có chuyển động, nhãn, marker, MiniMap, bộ điều khiển và chế độ toàn màn hình"]
  },
  "blueprint-dns-request": {
    title: "Từ DNS đến luồng yêu cầu",
    description: "Đi sâu vào cách một lần tra cứu domain trở thành yêu cầu tại lớp biên, đi qua kiểm tra chính sách, metadata của yêu cầu và metadata của phản hồi.",
    notes: ["Các bước truy vấn DNS resolver", "Ranh giới CDN và gateway", "Ghi chú bảo mật và observability nằm gần luồng yêu cầu"]
  },
  "blueprint-runtime": {
    title: "Vận hành và cân bằng tải",
    description: "Tập trung vào traffic từ API Gateway qua load balancer, frontend servers, CDN/Edge, backend cluster, message dispatcher và connection state.",
    notes: ["Chiến lược cân bằng tải là một phần chính của sơ đồ", "Trách nhiệm của frontend và backend được trình bày rõ", "Bảng kết nối và đường điều phối tách khỏi điểm nhận yêu cầu"]
  },
  "blueprint-storage": {
    title: "Lưu trữ, cache và phối hợp",
    description: "Xem độ ổn định khi backend ghi dữ liệu, distributed ID, lock, metadata, primary data, shard, replica, cold storage và cache policy.",
    notes: ["Cơ chế coordination nằm cạnh storage", "Lựa chọn cache không bị giấu sau database", "Metadata table hiện rõ như một thành phần routing"]
  },
  "blueprint-media-fanout": {
    title: "Tải tệp và fan-out",
    description: "Theo dõi từng raw chunk qua queue validation, processing workers, encoded media storage và các fan-out service như notification, search, analytics và payment.",
    notes: ["Xử lý tệp dựa trên queue", "Chi phí tiến trình xử lý và tín hiệu retry", "Các dịch vụ phía sau được thể hiện như những bên nhận fan-out"]
  }
};

const blueprintNodeCopies: Record<string, LocalizedNodeCopy> = {
  "dns-zone": {
    title: "Phân giải DNS",
    detail: "Máy chủ gốc, TLD, máy chủ tên có thẩm quyền, resolver và bước tìm IP mà máy khách nhìn thấy."
  },
  "client-phone": {
    title: "Di động / Trình duyệt",
    detail: "Người dùng nhập domain và bắt đầu luồng yêu cầu."
  },
  "recursive-resolver": {
    title: "Resolver đệ quy",
    detail: "Resolver của nhà mạng hoặc dịch vụ công cộng kiểm tra cache trước khi truy vấn DNS."
  },
  "root-ns": {
    title: "Root NS",
    detail: "Trả về máy chủ tên TLD cho .com, .org hoặc một hậu tố khác."
  },
  "tld-ns": {
    title: "TLD NS",
    detail: "Chỉ resolver đến máy chủ tên có thẩm quyền."
  },
  "authoritative-ns": {
    title: "Máy chủ tên có thẩm quyền",
    detail: "Trả về bản ghi cuối, TTL và đích canonical."
  },
  "resolved-ip": {
    title: "IP đã phân giải",
    detail: "IP, CNAME, TTL, trạng thái DNSSEC và khả năng cache."
  },
  "request-zone": {
    title: "Yêu cầu từ máy khách và chính sách lớp biên",
    detail: "Metadata của yêu cầu, kiểm soát bảo mật, CDN, API gateway và thông tin phản hồi."
  },
  "request-envelope": {
    title: "Gói thông tin yêu cầu",
    detail: "Header, ID yêu cầu, khóa idempotency, token xác thực, ngôn ngữ và cách nén."
  },
  "cdn-edge": {
    title: "CDN / Lớp biên",
    detail: "TLS, cache tài nguyên tĩnh, WAF, kiểm tra bot và định tuyến theo khu vực."
  },
  "api-gateway-blueprint": {
    title: "API Gateway",
    detail: "Kiểm tra hợp lệ, bàn giao xác thực, giới hạn tần suất, định tuyến, đo mức sử dụng và loại yêu cầu trùng."
  },
  "response-envelope": {
    title: "Gói thông tin phản hồi",
    detail: "Mã 4xx/5xx, phân trang, header cache, cookie, độ trễ và mã lỗi."
  },
  "security-options": {
    title: "Các lựa chọn bảo mật",
    detail: "OAuth, quy tắc WAF, chính sách TLS, CSRF, ký yêu cầu và khoảng thời gian chống phát lại."
  },
  "observability-note": {
    title: "Dải chỉ số",
    detail: "Thời gian phản hồi, mã trạng thái lỗi, số kết nối đang hoạt động và thông báo lỗi."
  },
  "runtime-zone": {
    title: "Cân bằng tải và vận hành",
    detail: "Định tuyến đầu vào, lựa chọn cân bằng tải, máy chủ frontend, cụm backend và đường điều phối."
  },
  "load-balancer": {
    title: "Bộ cân bằng tải",
    detail: "Round robin, gán trọng số, ít kết nối nhất, hashing và kiểm tra sức khỏe."
  },
  "frontend-servers": {
    title: "Các máy chủ frontend",
    detail: "HTTP, WebSocket, SSE, short polling, API truyền luồng và phiên trực tiếp."
  },
  "edge-static": {
    title: "Các máy chủ CDN / Edge",
    detail: "Tài nguyên tĩnh toàn cầu, luồng ABR, xử lý cache miss, lấy từ origin và cache theo khu vực."
  },
  "backend-cluster": {
    title: "Cụm backend",
    detail: "Cụm dịch vụ có ranh giới microservice, tự động mở rộng và áp lực CPU hoặc bộ nhớ."
  },
  "message-dispatcher": {
    title: "Bộ điều phối thông điệp",
    detail: "Chuyển thông điệp của từng phần dữ liệu đến máy chủ frontend đang giữ kết nối hoạt động."
  },
  "balancing-controls": {
    title: "Danh sách kiểm tra cân bằng tải",
    detail: "Kiểm tra đầu vào, xác thực, hạn chế tần suất, danh sách cho phép, điều tiết luồng và kết thúc TLS."
  },
  "server-state": {
    title: "Bảng kết nối",
    detail: "Người dùng, đối tượng kết nối, máy chủ phụ trách, băng thông và topic."
  },
  "coordination-zone": {
    title: "Các cơ chế phối hợp",
    detail: "Tạo ID, khóa, xử lý đồng thời và metadata định tuyến để giữ thao tác ghi phân tán ổn định."
  },
  "distributed-id": {
    title: "ID phân tán",
    detail: "UUID, Snowflake, các biến thể tự tăng, Baidu UID và Sonyflake."
  },
  "resource-lock": {
    title: "Khóa tài nguyên",
    detail: "Redis Redlock, Chubby, Zookeeper, thời hạn lease và tranh chấp khóa."
  },
  "concurrency-note": {
    title: "Các lựa chọn xử lý đồng thời",
    detail: "Tuần tự, theo lô, optimistic, pessimistic, retry và cập nhật idempotent."
  },
  "metadata-table": {
    title: "Metadata của từng phần dữ liệu truyền",
    detail: "Khóa, checksum, timestamp, máy chủ, con trỏ đối tượng và trạng thái retry."
  },
  "data-zone-blueprint": {
    title: "Cơ sở dữ liệu và cache",
    detail: "Kho chính, shard, replica, lưu trữ lạnh, cache trong bộ nhớ và chính sách loại bỏ."
  },
  "primary-db-blueprint": {
    title: "Database",
    detail: "RDBMS, wide-column, document, key-value, graph, quadtree và time-series."
  },
  shards: {
    title: "Các shard",
    detail: "Chia theo khoảng, hash, địa lý, thư mục hoặc hash lại nút nóng."
  },
  replicas: {
    title: "Các replica",
    detail: "Quorum, hinted handoff, Merkle tree, liên vùng và tách luồng đọc ghi."
  },
  "cold-storage": {
    title: "Lưu trữ lạnh",
    detail: "Bản ghi cũ, consistent hashing, vòng hash và truy cập kho lưu trữ."
  },
  "memory-cache": {
    title: "Cache trong bộ nhớ",
    detail: "Write-through, read-through, write-around và write-back."
  },
  "distributed-cache": {
    title: "Cache phân tán",
    detail: "Cache miss hoặc hit, mức dùng đĩa và bộ nhớ, loại bỏ và vô hiệu hóa dữ liệu."
  },
  "eviction-policy": {
    title: "Chính sách loại bỏ cache",
    detail: "LRU, LFU, FIFO, MRU, ngẫu nhiên, ít dùng nhất và hết hạn theo nhu cầu."
  },
  "media-zone": {
    title: "Luồng tải và xử lý tệp đa phương tiện",
    detail: "Tải từng phần, kiểm tra checksum, đưa vào queue, xử lý và lưu tệp đã mã hóa."
  },
  "object-storage": {
    title: "Object Storage",
    detail: "Các phần dữ liệu S3 thô, tải nhiều phần, con trỏ đối tượng và nguồn checksum."
  },
  "object-chunk-note": {
    title: "Với mỗi phần dữ liệu",
    detail: "Số thông điệp, tốc độ tiêu thụ, số đang truyền, số chờ xác nhận và giới hạn queue."
  },
  "upload-queue": {
    title: "Message Queue",
    detail: "Broker, pub/sub, kiểm tra checksum, retry và backpressure."
  },
  "processing-workers": {
    title: "Các tiến trình xử lý",
    detail: "Kiểm tra checksum, chuyển mã, quét, nén, giới hạn tần suất và đẩy tệp kết quả."
  },
  "encoded-storage": {
    title: "Encoded Media Storage",
    detail: "Media đã encode theo lossless hoặc lossy, kèm object count, compression ratio và failure count."
  },
  "media-cost-note": {
    title: "Chi phí xử lý",
    detail: "Thời gian tính toán, số lần thất bại, mức dùng CPU và đĩa, dung lượng lưu trữ cùng số đối tượng."
  },
  "fanout-zone": {
    title: "Các dịch vụ fan-out phổ biến",
    detail: "Fan-out qua pub/sub đến dịch vụ thông báo, tìm kiếm, analytics, gợi ý, tính phí và hệ thống bên thứ ba."
  },
  "pubsub-queue": {
    title: "Queue Pub/Sub",
    detail: "Các topic đi qua broker, có khóa retry và nhóm consumer."
  },
  "notification-service": {
    title: "Dịch vụ thông báo",
    detail: "Kiểm soát thư rác, từ cấm, loại trùng và retry bằng khóa idempotent."
  },
  "recommendation-service": {
    title: "Dịch vụ gợi ý",
    detail: "Lọc theo nội dung và lọc cộng tác."
  },
  "log-processing": {
    title: "Xử lý log",
    detail: "Chuẩn hóa log và phát các luồng observability."
  },
  "search-service": {
    title: "Dịch vụ tìm kiếm",
    detail: "Lập chỉ mục tài liệu và phục vụ lưu lượng truy vấn."
  },
  "analytics-service": {
    title: "Dịch vụ analytics",
    detail: "Sự kiện, dashboard, cohort, chuyển đổi và cảnh báo."
  },
  "payment-charge": {
    title: "Thu tiền",
    detail: "Khóa idempotent, thẻ hết hạn, số dư không đủ và ngân hàng bên thứ ba."
  }
};

const blueprintEdgeCopies: Record<string, string> = {
  "client-resolver": "tra cứu domain",
  "resolver-root": "máy chủ gốc?",
  "root-tld": "TLD NS",
  "tld-auth": "ANS",
  "auth-ip": "12.34.56.78",
  "ip-cdn": "kết nối",
  "request-cdn": "yêu cầu",
  "cdn-gateway": "không có trong cache gốc",
  "gateway-response": "phản hồi",
  "security-gateway": "chính sách",
  "gateway-metrics": "telemetry",
  "gateway-lb": "định tuyến",
  "lb-frontend": "đích đạt health check",
  "frontend-edge-static": "tài nguyên tĩnh / luồng",
  "frontend-backend": "lời gọi API",
  "backend-dispatcher": "điều phối",
  "dispatcher-state": "máy chủ giữ kết nối",
  "backend-id": "ID mới",
  "backend-lock": "bảo vệ thao tác ghi",
  "backend-metadata": "bản ghi phần dữ liệu",
  "backend-primary": "giao dịch",
  "primary-shards": "phân vùng",
  "primary-replicas": "tạo bản sao",
  "primary-cold": "lưu trữ",
  "backend-cache": "dữ liệu đọc thường xuyên",
  "cache-distributed": "vô hiệu hóa",
  "metadata-object": "con trỏ đối tượng",
  "object-queue": "sự kiện phần dữ liệu",
  "queue-workers": "nhận xử lý",
  "workers-storage": "tệp đã xử lý",
  "workers-cost": "chỉ số chi phí",
  "encoded-pubsub": "fan-out",
  "pubsub-notify": "thông báo",
  "pubsub-reco": "gợi ý",
  "pubsub-log": "log",
  "pubsub-search": "lập chỉ mục",
  "pubsub-analytics": "sự kiện",
  "pubsub-payment": "thu tiền"
};

function localizeNode(node: StudioFlowArchitectureNodeSpec): StudioFlowArchitectureNodeSpec {
  return { ...node, ...blueprintNodeCopies[node.id] };
}

/** The system blueprint with Vietnamese titles, details and edge labels. */
export function localizeStudioBlueprint(demo: StudioFlowArchitectureDemo): StudioFlowArchitectureDemo {
  return {
    ...demo,
    nodes: demo.nodes.map(localizeNode),
    edges: demo.edges.map((edge) => ({ ...edge, label: blueprintEdgeCopies[edge.id] ?? edge.label })),
    views: demo.views.map((view) => ({ ...view, ...blueprintViewCopies[view.id], nodes: view.nodes.map(localizeNode) }))
  };
}
