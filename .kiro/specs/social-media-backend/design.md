# Design Document: Social Media Backend Platform

## Overview

This document presents the technical design for a production-grade social media backend platform engineered to support millions of concurrent users with real-time capabilities, end-to-end encrypted messaging, short-form video processing, algorithmic content delivery, and comprehensive social graph management.

### Design Philosophy

The architecture follows these core principles:

1. **Microservices Architecture**: Domain-driven decomposition into bounded contexts with clear ownership boundaries
2. **Event-Driven Communication**: Asynchronous, loosely-coupled inter-service communication via Kafka
3. **Defense in Depth**: Multiple layers of security including E2E encryption, input validation, and zero-trust networking
4. **Observability First**: Comprehensive tracing, metrics, and logging from day one
5. **Graceful Degradation**: Circuit breakers, fallbacks, and cached responses for resilience
6. **Horizontal Scalability**: Stateless services with data partitioning for linear scaling

### Key Technical Decisions

| Decision | Rationale |
|----------|-----------|
| PostgreSQL + read replicas | Strong consistency for transactional data, mature ecosystem, horizontal read scaling |
| Redis Cluster | Sub-millisecond latency for hot data, pub/sub for real-time, cluster mode for HA |
| Elasticsearch | Full-text search, fuzzy matching, real-time indexing, relevance ranking |
| Kafka | High throughput (100K+ events/sec), durability, replay capability, consumer groups |
| HLS Adaptive Streaming | Industry standard for ABR, CDN-friendly, supports all resolutions |
| Signal Protocol | Gold standard for E2E encryption, forward secrecy, widely audited |
| gRPC (internal) | Efficient binary protocol, strongly-typed contracts, streaming support |
| GraphQL + REST | GraphQL for flexible client queries, REST for simple operations and third-party integrations |

---

## Architecture

### System Architecture Overview

```mermaid
graph TB
    subgraph "Client Layer"
        MOBILE[Mobile Apps]
        WEB[Web Apps]
        THIRD[Third-Party APIs]
    end

    subgraph "Edge Layer"
        CDN[CDN Edge Locations]
        WAF[Web Application Firewall]
        LB[DNS Load Balancer]
    end

    subgraph "Gateway Layer"
        APIGW[API Gateway]
        WSGW[WebSocket Gateway]
    end

    subgraph "Service Layer"
        AUTH[Auth Service]
        USER[User Service]
        MSG[Messaging Service]
        CONTENT[Content Service]
        FEED[Feed Service]
        REELS[Reels Service]
        STORIES[Stories Service]
        FOLLOW[Follower Service]
        NOTIFY[Notification Service]
        SEARCH[Search Service]
        MOD[Moderation Service]
        ANALYTICS[Analytics Service]
    end

    subgraph "Media Pipeline"
        UPLOAD[Upload Service]
        TRANSCODE[Transcoder]
        THUMB[Thumbnail Generator]
    end

    subgraph "Data Layer"
        PG[(PostgreSQL)]
        REDIS[(Redis Cluster)]
        ES[(Elasticsearch)]
        S3[(S3 Object Store)]
        KAFKA[Apache Kafka]
    end

    MOBILE --> CDN
    WEB --> CDN
    THIRD --> WAF
    CDN --> LB
    LB --> APIGW
    LB --> WSGW
    APIGW --> AUTH & USER & MSG & CONTENT & FEED & REELS
    APIGW --> STORIES & FOLLOW & NOTIFY & SEARCH & ANALYTICS
    WSGW --> MSG & NOTIFY
```

### Service Dependency Graph

```mermaid
graph LR
    subgraph "Core Services"
        AUTH[Auth Service]
        USER[User Service]
    end

    subgraph "Social Services"
        FOLLOW[Follower Service]
        CONTENT[Content Service]
        MSG[Messaging Service]
    end

    subgraph "Derived Services"
        FEED[Feed Service]
        NOTIFY[Notification Service]
        SEARCH[Search Service]
        ANALYTICS[Analytics Service]
    end

    AUTH --> USER
    USER --> FOLLOW
    FOLLOW --> FEED
    CONTENT --> FEED
    FOLLOW --> MSG
    CONTENT --> NOTIFY
    MSG --> NOTIFY
    CONTENT --> SEARCH
    USER --> SEARCH
```

---

## Components and Interfaces

### API Gateway

The API Gateway serves as the single entry point for all client requests.

#### REST Endpoints

```
POST   /v1/auth/register
POST   /v1/auth/login
POST   /v1/auth/refresh
POST   /v1/auth/oauth/{provider}

GET    /v1/users/{userId}
PATCH  /v1/users/me
PUT    /v1/users/me/avatar
DELETE /v1/users/me

GET    /v1/feed?mode={algorithmic|chronological}
POST   /v1/posts
GET    /v1/posts/{postId}
DELETE /v1/posts/{postId}
POST   /v1/posts/{postId}/like

POST   /v1/reels
GET    /v1/reels/foryou
GET    /v1/reels/trending
POST   /v1/reels/{reelId}/duet

POST   /v1/conversations
GET    /v1/conversations/{id}/messages
POST   /v1/conversations/{id}/messages

POST   /v1/users/{userId}/follow
DELETE /v1/users/{userId}/follow
GET    /v1/users/{userId}/followers
POST   /v1/users/{userId}/block

GET    /v1/notifications
GET    /v1/search?q={query}
```


#### GraphQL Schema (Key Types)

```graphql
type User {
  id: ID!
  username: String!
  displayName: String!
  bio: String
  avatar: Media
  isVerified: Boolean!
  isPrivate: Boolean!
  followerCount: Int!
  followingCount: Int!
  postCount: Int!
}

type Post {
  id: ID!
  author: User!
  content: String
  media: [Media!]
  likeCount: Int!
  commentCount: Int!
  shareCount: Int!
  isLiked: Boolean!
  createdAt: DateTime!
}

type Reel {
  id: ID!
  author: User!
  video: Media!
  audio: Audio
  caption: String
  likeCount: Int!
  viewCount: Int!
}

type Conversation {
  id: ID!
  type: ConversationType!
  participants: [User!]!
  lastMessage: Message
  unreadCount: Int!
}

type Message {
  id: ID!
  sender: User!
  content: String
  media: Media
  state: MessageState!
  createdAt: DateTime!
}

type Query {
  me: User!
  user(id: ID!): User
  feed(mode: FeedMode!, cursor: Cursor, limit: Int): PaginatedPosts!
  conversation(id: ID!): Conversation
  notifications(cursor: Cursor, limit: Int): [Notification!]!
  search(query: String!, type: SearchType): SearchResult!
}

type Mutation {
  createPost(input: CreatePostInput!): Post!
  likePost(postId: ID!): Boolean!
  sendMessage(input: SendMessageInput!): Message!
  followUser(userId: ID!): FollowResult!
}

type Subscription {
  messageReceived(conversationId: ID): Message!
  notificationReceived: Notification!
  userPresence(userId: ID): UserPresence!
}
```

#### WebSocket Protocol

```
Connection:
  Client → CONNECT {token: <jwt>}
  Server → CONNECTED {connectionId, userId}

Subscriptions:
  Client → SUBSCRIBE {channel: "conversation:<id>"}
  Server → SUBSCRIBED {channel}

Events:
  message:received  → {id, senderId, content, timestamp}
  typing:indicator  → {userId, isTyping}
  presence:update   → {userId, status, lastSeen}
  notification:new  → {notification}
```

---

### Auth Service

#### Responsibilities

- User registration and credential management
- JWT token issuance and validation
- OAuth 2.0 integration (Google, Apple, Facebook)
- Multi-factor authentication (TOTP, SMS)
- Session management and token revocation

#### Token Structure

```json
{
  "header": {
    "alg": "RS256",
    "typ": "JWT",
    "kid": "key-id-2024-01"
  },
  "payload": {
    "sub": "user-uuid",
    "iss": "https://api.social-platform.com",
    "aud": "social-platform-app",
    "exp": 1704067200,
    "iat": 1704066300,
    "scope": ["read", "write"],
    "device_id": "device-fingerprint-hash",
    "session_id": "session-uuid"
  }
}
```

---

### Messaging Service

#### Responsibilities

- Direct and group conversation management
- End-to-end encrypted message handling using Signal Protocol
- Message delivery state tracking
- Typing indicators and presence

#### Signal Protocol Flow

```mermaid
sequenceDiagram
    participant A as User A
    participant S as Server
    participant B as User B
    
    A->>S: Upload key bundle (identity, signed prekey, one-time prekeys)
    B->>S: Fetch A's key bundle
    B->>B: X3DH key agreement → shared secret
    B->>S: Send initial encrypted message
    S->>A: Deliver encrypted message
    A->>A: Complete X3DH → derive same secret
    
    Note over A,B: Double Ratchet for ongoing messages
    A->>A: Encrypt with Double Ratchet
    A->>S: Send encrypted message
    S->>B: Deliver (server cannot decrypt)
    B->>B: Decrypt with Double Ratchet
```

#### Key Storage Structure

```
User Key Bundle:
├── identity_key_pair: {public_key, private_key}
├── signed_prekey: {public_key, signature, timestamp}
├── one_time_prekeys: [{public_key, id}]
└── kyber_prekeys: [{public_key, id}]  // Post-quantum

Session State (per conversation):
├── root_key: bytes
├── chain_key_send: bytes
├── chain_key_receive: bytes
├── sending_ratchet_key: {public, private}
└── receiving_ratchet_key: {public}
```


---

### Reels Service

#### Responsibilities

- Short-form video lifecycle management
- "For You" recommendation algorithm
- Trending detection and promotion
- Audio library and duet features

#### "For You" Recommendation Algorithm

```mermaid
flowchart TB
    subgraph "Stage 1: Candidate Generation"
        CF[Collaborative Filtering]
        CB[Content-Based Embeddings]
        FW[Follow Graph]
    end

    subgraph "Stage 2: Ranking"
        RANK[XGBoost Model]
    end

    subgraph "Stage 3: Re-ranking"
        DIVERSITY[Diversity Injection]
        FRESHNESS[Freshness Boost]
    end

    CF --> CAND[Candidate Pool: 500]
    CB --> CAND
    FW --> CAND
    CAND --> RANK
    RANK --> SCORED[Scored: 100]
    SCORED --> DIVERSITY --> FRESHNESS --> FINAL[Final: 10]
```

#### Ranking Features

```python
FEATURES = {
    # Engagement (highest weight)
    "watch_time_ratio": "actual_watch / duration",
    "completion_rate": "completed / viewed",
    "like_rate": "likes / views",
    "share_rate": "shares / views * 3",  # Weighted higher
    
    # Relationship
    "is_following": "binary",
    "mutual_followers": "count",
    "past_engagement": "weighted history",
    
    # Content similarity
    "embedding_similarity": "cosine(user, content)",
    "hashtag_match": "overlap score",
    
    # Recency
    "age_hours": "hours since post",
    "recency_decay": "exp(-age / 24)",
}

def compute_score(f, w):
    base = (w.watch * f.watch_time_ratio + 
            w.complete * f.completion_rate +
            w.like * f.like_rate +
            w.share * f.share_rate)
    return base * f.recency_decay
```

#### Trending Detection

```
trending_score = velocity * 0.4 + volume * 0.4 + uniqueness * 0.2

velocity = (engagement_now - engagement_prev) / engagement_prev
volume = engagement_now / platform_avg
uniqueness = unique_users / total_engagements

Thresholds:
  score > 1.5 AND engagement > 1000: TRENDING
  score > 3.0 AND engagement > 5000: VIRAL
```

---

### Follower Service

#### Responsibilities

- Follow/unfollow relationship management
- Private account follow requests
- Follower lists and mutual followers
- Follow suggestions and blocking

#### Social Graph Schema

```mermaid
erDiagram
    USERS ||--o{ FOLLOWS : initiates
    USERS ||--o{ FOLLOWS : receives
    USERS ||--o{ BLOCKS : blocks
    USERS ||--o{ FOLLOW_REQUESTS : requests

    FOLLOWS {
        uuid id PK
        uuid follower_id FK
        uuid followee_id FK
        timestamp created_at
    }
    
    BLOCKS {
        uuid blocker_id FK
        uuid blocked_id FK
        timestamp created_at
    }
    
    FOLLOW_REQUESTS {
        uuid requester_id FK
        uuid target_id FK
        varchar status
    }
```

#### Follow Suggestion Algorithm

```
Scoring signals:
  1. Mutual connections (40%): mutual_count / log(follower_count)
  2. Interaction history (30%): views*1 + likes*2 + comments*5
  3. Content similarity (20%): embedding cosine similarity
  4. Social proof (10%): followed by users you follow

Return: top 20 users with score > threshold
```

---

### Feed Service

#### Responsibilities

- Personalized feed generation
- Chronological and algorithmic modes
- Pre-computed feed caching
- Recommended content injection

#### Feed Architecture

```mermaid
flowchart LR
    KAFKA[Kafka Events] --> WORKER[Feed Workers]
    WORKER --> CACHE[(Redis Feeds)]
    API[Feed API] --> CACHE
    CACHE -->|miss| RANK[On-demand Rank]
    RANK --> API
```

#### Ranking Formula

```
score = engagement_score * 0.4 + relationship_score * 0.3 + 
        recency_score * 0.2 + quality_score * 0.1

engagement_score = (likes + comments*3 + shares*5 + saves*4) / log(impressions)
relationship_score = is_following*1 + mutuals*0.05 + interactions*2
recency_score = exp(-hours_since_post / 48)
```


---

### Media Pipeline

#### Responsibilities

- Chunked/resumable uploads
- Image and video transcoding
- HLS adaptive streaming
- Thumbnail generation
- CDN distribution

#### Upload Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as API Gateway
    participant U as Upload Service
    participant S3 as Object Store
    participant K as Kafka
    participant T as Transcoder

    C->>API: POST /media/upload-url
    API->>U: Request upload
    U->>S3: Create multipart upload
    S3-->>U: Upload ID
    U-->>C: Presigned URLs (chunks)
    
    loop Each chunk
        C->>S3: PUT chunk
    end
    
    C->>API: POST /media/confirm
    U->>S3: Complete upload
    U->>K: MediaUploaded event
    U-->>C: Media ID (processing)
    
    K->>T: Consume event
    T->>T: Transcode to HLS
    T->>S3: Upload variants
    T->>K: MediaReady event
```

#### HLS Transcoding Output

```
Output structure:
├── manifest.m3u8        # Master playlist
├── 360p/playlist.m3u8   # 800kbps
├── 480p/playlist.m3u8   # 1.5Mbps
├── 720p/playlist.m3u8   # 3Mbps
├── 1080p/playlist.m3u8  # 6Mbps
└── thumbnails/*.jpg

Settings:
  - GOP: 2 seconds
  - Segments: 2 seconds
  - Codec: H.264 + AAC
  - Container: fMP4
```

---

## Data Models

### PostgreSQL Schema

```sql
-- Users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(30) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255),
    display_name VARCHAR(50),
    bio VARCHAR(150),
    avatar_url TEXT,
    is_verified BOOLEAN DEFAULT FALSE,
    is_private BOOLEAN DEFAULT FALSE,
    is_banned BOOLEAN DEFAULT FALSE,
    strike_count INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_users_username ON users(username);
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_created_at ON users(created_at DESC);

-- Follows
CREATE TABLE follows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    follower_id UUID NOT NULL REFERENCES users(id),
    followee_id UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(follower_id, followee_id)
);

CREATE INDEX idx_follows_follower ON follows(follower_id);
CREATE INDEX idx_follows_followee ON follows(followee_id);
CREATE INDEX idx_follows_created ON follows(created_at DESC);

-- Posts
CREATE TABLE posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id),
    content TEXT,
    post_type VARCHAR(20) NOT NULL,  -- text, image, carousel, video
    like_count INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,
    share_count INTEGER DEFAULT 0,
    save_count INTEGER DEFAULT 0,
    is_edited BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_posts_author ON posts(author_id);
CREATE INDEX idx_posts_created ON posts(created_at DESC);
CREATE INDEX idx_posts_type_created ON posts(post_type, created_at DESC);

-- Conversations
CREATE TABLE conversations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(20) NOT NULL,  -- direct, group
    name VARCHAR(100),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Conversation participants
CREATE TABLE conversation_participants (
    conversation_id UUID REFERENCES conversations(id),
    user_id UUID REFERENCES users(id),
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    last_read_at TIMESTAMPTZ,
    PRIMARY KEY (conversation_id, user_id)
);

-- Messages (encrypted envelope storage)
CREATE TABLE messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id UUID NOT NULL REFERENCES conversations(id),
    sender_id UUID NOT NULL REFERENCES users(id),
    message_type VARCHAR(20) NOT NULL,  -- text, image, video, etc.
    encrypted_content BYTEA NOT NULL,   -- Signal Protocol encrypted
    ephemeral_key BYTEA NOT NULL,
    message_number INTEGER NOT NULL,
    previous_chain_length INTEGER,
    state VARCHAR(20) DEFAULT 'sent',  -- sent, delivered, read
    created_at TIMESTAMPTZ DEFAULT NOW(),
    edited_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at DESC);
CREATE INDEX idx_messages_sender ON messages(sender_id);
```


```sql
-- Reels
CREATE TABLE reels (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id),
    video_url TEXT NOT NULL,
    thumbnail_url TEXT,
    audio_id UUID REFERENCES audio_tracks(id),
    caption TEXT,
    duration_seconds INTEGER NOT NULL,
    like_count INTEGER DEFAULT 0,
    comment_count INTEGER DEFAULT 0,
    share_count INTEGER DEFAULT 0,
    view_count INTEGER DEFAULT 0,
    is_trending BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_reels_author ON reels(author_id);
CREATE INDEX idx_reels_trending ON reels(is_trending, created_at DESC) WHERE is_trending = TRUE;
CREATE INDEX idx_reels_created ON reels(created_at DESC);

-- Stories
CREATE TABLE stories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id),
    media_url TEXT NOT NULL,
    media_type VARCHAR(20) NOT NULL,  -- image, video
    duration_seconds INTEGER,
    expires_at TIMESTAMPTZ NOT NULL,  -- created_at + 24 hours
    view_count INTEGER DEFAULT 0,
    is_close_friends BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_stories_author ON stories(author_id, created_at DESC);
CREATE INDEX idx_stories_expires ON stories(expires_at) WHERE deleted_at IS NULL;

-- Notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    type VARCHAR(30) NOT NULL,  -- like, comment, follow, mention, etc.
    actor_id UUID REFERENCES users(id),
    target_type VARCHAR(30),  -- post, reel, comment, user
    target_id UUID,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications(user_id, is_read) WHERE is_read = FALSE;

-- User key bundles (Signal Protocol)
CREATE TABLE user_key_bundles (
    user_id UUID PRIMARY KEY REFERENCES users(id),
    identity_key_public BYTEA NOT NULL,
    signed_prekey_public BYTEA NOT NULL,
    signed_prekey_signature BYTEA NOT NULL,
    signed_prekey_updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE one_time_prekeys (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    prekey_id INTEGER NOT NULL,
    public_key BYTEA NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_prekeys_available ON one_time_prekeys(user_id, is_used) WHERE is_used = FALSE;
```

### Redis Data Structures

```
# Session Storage
session:{session_id} → {user_id, device_id, created_at, expires_at}
TTL: 24 hours

# User Cache
user:{user_id} → JSON({username, display_name, avatar_url, is_verified, ...})
TTL: 5 minutes

# Follower Counts (eventually consistent counters)
followers:{user_id} → INTEGER
following:{user_id} → INTEGER
TTL: 60 seconds (refreshed from DB on miss)

# Pre-computed Feed Cache
feed:{user_id}:algorithmic → ZSET(post_id, score)
feed:{user_id}:chronological → ZSET(post_id, timestamp)
TTL: 1 minute (refreshed by background workers)

# Conversation Cache
conversation:{conv_id}:participants → SET(user_id)
conversation:{conv_id}:last_message → JSON({id, sender_id, preview, timestamp})
TTL: 1 hour

# Online Presence
presence:{user_id} → {status, last_seen, socket_ids}
TTL: 30 seconds (heartbeat refresh)

# Typing Indicators
typing:{conversation_id} → SET(user_id)
TTL: 5 seconds (refreshed on each keystroke)

# Rate Limiting
ratelimit:{user_id}:{endpoint} → INTEGER (count in window)
TTL: 60 seconds

# Notification Batching
notifbatch:{user_id}:{type} → JSON({actors, count, last_updated})
TTL: 5 minutes

# WebSocket Connection Registry
ws:connections:{user_id} → SET(connection_id)
ws:connection:{connection_id} → {device_id, connected_at}

# Trending Topics
trending:topics → ZSET(hashtag, velocity_score)
TTL: 5 minutes (refreshed by background job)

# Reels For You Cache
reels:foryou:{user_id} → LIST(reel_id)
TTL: 10 minutes

# Media Upload State
upload:{upload_id} → {user_id, chunks_received, total_chunks, status}
TTL: 24 hours
```


### Elasticsearch Indices

```json
// Users Index
{
  "mappings": {
    "properties": {
      "id": { "type": "keyword" },
      "username": {
        "type": "text",
        "analyzer": "standard",
        "fields": {
          "keyword": { "type": "keyword" },
          "suggest": { "type": "completion" }
        }
      },
      "display_name": {
        "type": "text",
        "analyzer": "standard",
        "fields": {
          "suggest": { "type": "completion" }
        }
      },
      "bio": { "type": "text", "analyzer": "standard" },
      "is_verified": { "type": "boolean" },
      "follower_count": { "type": "integer" },
      "created_at": { "type": "date" }
    }
  }
}

// Posts Index
{
  "mappings": {
    "properties": {
      "id": { "type": "keyword" },
      "author_id": { "type": "keyword" },
      "author_username": { "type": "keyword" },
      "content": {
        "type": "text",
        "analyzer": "standard"
      },
      "hashtags": {
        "type": "keyword",
        "fields": {
          "suggest": { "type": "completion" }
        }
      },
      "mentions": { "type": "keyword" },
      "post_type": { "type": "keyword" },
      "like_count": { "type": "integer" },
      "comment_count": { "type": "integer" },
      "created_at": { "type": "date" },
      "embedding": {
        "type": "dense_vector",
        "dims": 768,
        "index": true,
        "similarity": "cosine"
      }
    }
  }
}

// Reels Index
{
  "mappings": {
    "properties": {
      "id": { "type": "keyword" },
      "author_id": { "type": "keyword" },
      "caption": { "type": "text" },
      "hashtags": { "type": "keyword" },
      "audio_name": { "type": "text" },
      "view_count": { "type": "integer" },
      "like_count": { "type": "integer" },
      "is_trending": { "type": "boolean" },
      "created_at": { "type": "date" },
      "embedding": {
        "type": "dense_vector",
        "dims": 768,
        "similarity": "cosine"
      }
    }
  }
}

// Hashtags Index
{
  "mappings": {
    "properties": {
      "hashtag": {
        "type": "keyword",
        "fields": {
          "suggest": { "type": "completion" }
        }
      },
      "post_count": { "type": "integer" },
      "reel_count": { "type": "integer" },
      "velocity": { "type": "float" },  // Rate of change
      "trending_score": { "type": "float" },
      "last_updated": { "type": "date" }
    }
  }
}
```

---

## Sequence Diagrams

### Real-Time Chat Flow

```mermaid
sequenceDiagram
    participant A as User A (Sender)
    participant WSGW as WebSocket Gateway
    participant MSG as Messaging Service
    participant K as Kafka
    participant DB as PostgreSQL
    participant R as Redis
    participant B as User B (Recipient)

    A->>WSGW: WebSocket: message:send
    Note over A,WSGW: {conversationId, encryptedContent, ephemeralKey}
    
    WSGW->>MSG: gRPC: SendMessage
    MSG->>MSG: Validate user in conversation
    MSG->>DB: INSERT message (encrypted)
    MSG->>R: Update conversation cache
    MSG->>K: Publish MessageCreated event
    MSG-->>WSGW: {messageId, timestamp}
    
    WSGW-->>A: message:received {messageId, state: sent}
    
    K->>MSG: Consume MessageCreated
    MSG->>R: Get online recipients
    MSG->>WSGW: Push to User B's connections
    
    WSGW->>B: message:received {messageId, encryptedContent}
    
    B->>WSGW: message:read {messageId}
    WSGW->>MSG: Mark as read
    MSG->>DB: UPDATE message SET state = 'read'
    MSG->>K: Publish MessageRead event
    
    K->>MSG: Consume MessageRead
    MSG->>WSGW: Push read receipt
    WSGW->>A: message:state {messageId, state: read}
```


### Reels Upload and Processing Flow

```mermaid
sequenceDiagram
    participant C as Client
    participant API as API Gateway
    participant REELS as Reels Service
    participant U as Upload Service
    participant S3 as Object Store
    participant K as Kafka
    participant T as Transcoder
    participant CDN as CDN

    C->>API: POST /reels (metadata)
    API->>REELS: CreateReel
    REELS->>REELS: Validate (duration < 90s, size < 500MB)
    REELS->>U: Request upload URL
    U->>S3: Create multipart upload
    U-->>REELS: Upload ID + presigned URLs
    REELS-->>C: {reelId, uploadUrls}

    loop Each chunk
        C->>S3: PUT chunk (presigned URL)
    end

    C->>API: POST /reels/{id}/confirm
    API->>REELS: ConfirmUpload
    REELS->>U: Complete upload
    U->>S3: Complete multipart upload
    U->>K: Publish VideoUploaded event
    REELS-->>C: {status: processing}

    K->>T: Consume VideoUploaded
    T->>S3: Download original
    T->>T: Extract metadata
    T->>T: Transcode to HLS (360p, 480p, 720p, 1080p)
    T->>T: Generate thumbnails
    T->>S3: Upload HLS segments
    T->>CDN: Invalidate cache
    T->>K: Publish VideoReady event

    K->>REELS: Consume VideoReady
    REELS->>REELS: Update reel status
    REELS->>K: Publish ReelCreated event
    
    Note over K: Feed workers consume and index
```

### Follow Flow (Public Account)

```mermaid
sequenceDiagram
    participant A as User A (Follower)
    participant API as API Gateway
    participant F as Follower Service
    participant DB as PostgreSQL
    participant R as Redis
    participant K as Kafka
    participant N as Notification Service

    A->>API: POST /users/{B}/follow
    API->>F: FollowUser
    
    F->>DB: SELECT is_private, is_banned FROM users WHERE id = B
    DB-->>F: {is_private: false, is_banned: false}
    
    F->>DB: SELECT * FROM blocks WHERE blocker_id = B AND blocked_id = A
    DB-->>F: (empty - not blocked)
    
    F->>DB: BEGIN TRANSACTION
    F->>DB: INSERT INTO follows (follower_id, followee_id)
    F->>DB: UPDATE users SET follower_count = follower_count + 1 WHERE id = B
    F->>DB: UPDATE users SET following_count = following_count + 1 WHERE id = A
    F->>DB: COMMIT
    
    F->>R: INCR followers:{B}
    F->>R: INCR following:{A}
    F->>R: SADD following:{A} {B}
    
    F->>K: Publish FollowCreated event
    
    F-->>API: {success: true, status: followed}
    API-->>A: {success: true}
    
    K->>N: Consume FollowCreated
    N->>N: Create notification for B
    N->>K: Publish NotificationCreated
    
    Note over K: Feed workers update A's feed with B's posts
```

### Follow Flow (Private Account)

```mermaid
sequenceDiagram
    participant A as User A (Requester)
    participant B as User B (Private Account Owner)
    participant F as Follower Service
    participant N as Notification Service
    participant K as Kafka

    A->>F: POST /users/{B}/follow
    F->>F: Check B.is_private = true
    F->>F: CREATE FollowRequest (status: pending)
    F->>K: Publish FollowRequestCreated
    F-->>A: {status: pending}

    K->>N: Consume event
    N->>B: Notification: "A requested to follow you"

    B->>F: POST /follow-requests/{req_id}/approve
    F->>F: UPDATE FollowRequest SET status = 'approved'
    F->>F: CREATE Follow relationship
    F->>F: Update counts atomically
    F->>K: Publish FollowCreated
    F-->>B: {success: true}

    K->>N: Consume event
    N->>A: Notification: "B accepted your follow request"
```


---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Authentication Properties

**Property 1: Valid Registration Creates Account**
*For any* valid email, username (3-30 alphanumeric characters with underscores/periods), and password, the Auth_Service SHALL create a new user account and return a valid JWT access token and refresh token pair.
**Validates: Requirements 1.1**

**Property 2: JWT Token Structure**
*For any* successful login with valid credentials, the returned JWT access token SHALL be properly signed, contain the correct user ID as subject, and have an expiry claim within the configured lifetime.
**Validates: Requirements 1.3**

**Property 3: Token Refresh Preserves Session**
*For any* valid, non-expired refresh token, the Auth_Service SHALL issue a new access token that references the same user and session.
**Validates: Requirements 1.5**

**Property 4: Invalid Refresh Token Rejection**
*For any* expired or revoked refresh token, the Auth_Service SHALL reject the request with a 401 Unauthorized response.
**Validates: Requirements 1.6**

**Property 5: Password Hashing Format**
*For any* password, the stored hash SHALL use bcrypt format with a cost factor of at least 12.
**Validates: Requirements 1.9**

**Property 6: Account Lockout Threshold**
*For any* account with more than 5 failed login attempts within 15 minutes, the Auth_Service SHALL reject subsequent login attempts with an account locked error.
**Validates: Requirements 1.8**

### Messaging Properties

**Property 7: E2E Encryption Applied**
*For any* message sent through the system, the stored and transmitted form SHALL contain encrypted content such that the server cannot access plaintext without the recipient's keys.
**Validates: Requirements 3.1**

**Property 8: Offline Message Delivery**
*For any* message sent to an offline recipient, the Messaging_Service SHALL store the encrypted message and deliver it when the recipient next connects.
**Validates: Requirements 3.2**

**Property 9: Message State Transitions**
*For any* message, the state SHALL transition monotonically through sent → delivered → read, and each transition SHALL emit an event to the sender.
**Validates: Requirements 3.5**

**Property 10: Message Pagination Order**
*For any* conversation with multiple messages, the Messaging_Service SHALL return messages in reverse chronological order (newest first) with consistent cursor-based pagination.
**Validates: Requirements 3.11**

**Property 11: X3DH Key Agreement**
*For any* first message between two users who have never communicated, the Messaging_Service SHALL complete X3DH key exchange and derive a shared secret before message delivery.
**Validates: Requirements 3.12**

**Property 12: Group Participant Constraints**
*For any* group chat creation request, the Messaging_Service SHALL accept requests with 2 to 1024 participants and reject requests outside this range.
**Validates: Requirements 3.6**

**Property 13: Message Deletion Window**
*For any* message deletion request within 48 hours of sending, the Messaging_Service SHALL remove the message for all participants and emit a MessageDeleted event.
**Validates: Requirements 3.9**

### Social Graph Properties

**Property 14: Follow Atomicity**
*For any* follow request to a public account, the Follower_Service SHALL atomically create the follow relationship AND increment both users' counts, or perform neither operation on failure.
**Validates: Requirements 5.1**

**Property 15: Unfollow Atomicity**
*For any* unfollow request, the Follower_Service SHALL atomically remove the follow relationship AND decrement both users' counts, or perform neither operation on failure.
**Validates: Requirements 5.4**

**Property 16: Mutual Followers Intersection**
*For any* two users, the Follower_Service SHALL return exactly the intersection of their follower sets when queried for mutual followers.
**Validates: Requirements 5.6**

**Property 17: Block Removes Follows**
*For any* block operation between two users who have existing follow relationships, the Follower_Service SHALL remove all follow relationships in both directions.
**Validates: Requirements 5.8**

**Property 18: Block Prevents Future Follows**
*For any* pair of users where one has blocked the other, the Follower_Service SHALL reject any follow request in either direction.
**Validates: Requirements 5.8**

**Property 19: Private Account Pending State**
*For any* follow request to a private account, the Follower_Service SHALL create a pending follow request instead of an immediate follow relationship.
**Validates: Requirements 5.2**

### Content Properties

**Property 20: Post Creation Validation**
*For any* post creation request with valid content, the Content_Service SHALL store the post and make it retrievable.
**Validates: Requirements 6.1**

**Property 21: Post Type Constraints**
*For any* post, the content SHALL conform to type constraints: text-only (≤2200 chars), carousel (≤10 images), video (≤60 seconds).
**Validates: Requirements 6.2**

**Property 22: Hashtag Extraction**
*For any* post content containing hashtag patterns (#followed by word characters), the Content_Service SHALL extract all hashtags and index them for search.
**Validates: Requirements 6.3**

**Property 23: Like Count Consistency**
*For any* post, the like_count SHALL equal the number of user-post like relationships in the database for that post.
**Validates: Requirements 6.7**

**Property 24: Comment Count Consistency**
*For any* post, the comment_count SHALL equal the number of non-deleted comments in the database for that post.
**Validates: Requirements 6.8**

**Property 25: Post Deletion Soft Delete**
*For any* post deletion request from the author, the Content_Service SHALL set deleted_at timestamp and the post SHALL not appear in any feed queries.
**Validates: Requirements 6.13**


### Reels Properties

**Property 26: Video Duration Constraint**
*For any* reel upload, the Reels_Service SHALL reject videos exceeding 90 seconds duration.
**Validates: Requirements 4.10**

**Property 27: View Count Threshold**
*For any* reel view, the view_count SHALL only increment after 3 seconds of watch time.
**Validates: Requirements 4.11**

**Property 28: Trending Threshold Detection**
*For any* reel that accumulates ≥1000 likes AND ≥500 shares within 1 hour, the Reels_Service SHALL mark it as trending.
**Validates: Requirements 4.7**

**Property 29: HLS Transcoding Completeness**
*For any* successfully transcoded video, the Media_Pipeline SHALL produce HLS segments at 360p, 480p, 720p, and 1080p resolutions with valid master playlist.
**Validates: Requirements 4.2**

### Security Properties

**Property 30: TLS Encryption**
*For all* client-server and inter-service communication, the system SHALL use TLS 1.3 encryption.
**Validates: Requirements 18.1**

**Property 31: AES-256 At-Rest Encryption**
*For any* sensitive data stored in databases or object storage, the system SHALL encrypt using AES-256.
**Validates: Requirements 18.2**

**Property 32: Input Validation**
*For any* API request with malformed or invalid parameters, the API_Gateway SHALL reject the request before it reaches downstream services.
**Validates: Requirements 18.4**

### Event System Properties

**Property 33: At-Least-Once Delivery**
*For any* event published to the Event_Bus, the system SHALL deliver the event to each subscribed consumer at least once.
**Validates: Requirements 15.1**

**Property 34: Event Ordering Per Entity**
*For any* entity (user, post, conversation), events SHALL be processed in the order they were published when partitioned by entity ID.
**Validates: Requirements 15.2**

**Property 35: Dead Letter Queue**
*For any* event that fails processing 5 times, the Event_Bus SHALL move the event to a dead-letter topic for inspection.
**Validates: Requirements 15.6**

### Rate Limiting Properties

**Property 36: Rate Limit Enforcement**
*For any* user exceeding the configured rate limit (100 req/min standard, 30 req/min write, 10 req/min upload), the API_Gateway SHALL return 429 Too Many Requests.
**Validates: Requirements 13.2**

**Property 37: Rate Limit Retry Header**
*For any* 429 response, the API_Gateway SHALL include a Retry-After header indicating when the client may retry.
**Validates: Requirements 13.3**

---

## Error Handling

### Error Response Format

All API errors use a consistent JSON structure:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Username must be 3-30 characters",
    "details": {
      "field": "username",
      "constraint": "length",
      "min": 3,
      "max": 30
    },
    "request_id": "req-abc123",
    "timestamp": "2024-01-15T10:30:00Z"
  }
}
```

### Error Code Taxonomy

| Category | Code Range | Examples |
|----------|------------|----------|
| Validation | 1000-1999 | INVALID_INPUT, CONSTRAINT_VIOLATION, MISSING_FIELD |
| Authentication | 2000-2999 | INVALID_TOKEN, TOKEN_EXPIRED, MFA_REQUIRED |
| Authorization | 3000-3999 | INSUFFICIENT_PERMISSIONS, ACCOUNT_PRIVATE, BLOCKED |
| Resource | 4000-4999 | NOT_FOUND, ALREADY_EXISTS, CONFLICT |
| Rate Limiting | 5000-5999 | RATE_LIMIT_EXCEEDED, QUOTA_EXCEEDED |
| Business Logic | 6000-6999 | FOLLOW_LIMIT_REACHED, POST_EDIT_WINDOW_CLOSED |
| System | 7000-7999 | SERVICE_UNAVAILABLE, CIRCUIT_BREAKER_OPEN, TIMEOUT |

### Circuit Breaker Pattern

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Open : 5 consecutive failures
    Open --> HalfOpen : 30 second timeout
    HalfOpen --> Closed : Success
    HalfOpen --> Open : Failure
    
    state Closed {
        [*] --> Normal
        Normal --> Normal : Request succeeds
    }
    
    state Open {
        [*] --> Failing
        Failing : Return cached/fallback response
    }
    
    state HalfOpen {
        [*] --> Testing
        Testing : Allow limited requests
    }
```

### Graceful Degradation Strategies

| Service Degraded | Fallback Strategy |
|------------------|-------------------|
| Feed Service | Return cached feed, skip real-time updates |
| Search Service | Return stale index results, disable typeahead |
| Notification Service | Queue for later delivery, skip real-time push |
| Analytics Service | Return cached metrics, skip real-time aggregation |
| Moderation Service | Allow content pending later review |
| Reels Recommendation | Fall back to chronological/trending feeds |

### Retry Strategies

```python
RETRY_CONFIG = {
    "inter_service_calls": {
        "max_retries": 3,
        "backoff": "exponential",
        "base_delay_ms": 100,
        "max_delay_ms": 5000,
        "jitter": True
    },
    "event_processing": {
        "max_retries": 5,
        "backoff": "exponential", 
        "base_delay_ms": 1000,
        "max_delay_ms": 60000
    },
    "external_apis": {
        "push_notifications": {
            "max_retries": 3,
            "delays_ms": [1000, 4000, 16000]
        }
    }
}
```


---

## Security Considerations

### Authentication Security

| Threat | Mitigation |
|--------|------------|
| Credential stuffing | Rate limiting per IP + per account, device fingerprinting |
| Brute force | Account lockout after 5 failures, CAPTCHA on suspicious attempts |
| Session hijacking | Short-lived access tokens (15 min), secure cookie flags, token binding |
| Token theft | Refresh token rotation, token revocation on suspicious activity |
| OAuth redirect attacks | PKCE for public clients, strict redirect URI validation |

### Authorization Model

```mermaid
flowchart TB
    subgraph "Permission Hierarchy"
        OWNER[Owner: Full control over own resources]
        FOLLOWER[Follower: View public content of followed accounts]
        PUBLIC[Public: View public profiles and content]
        BLOCKED[Blocked: No access to blocker's content]
    end

    subgraph "Resource Access Matrix"
        OWN_POST[Own Posts: CRUD + interactions]
        FOLLOWED_POST[Followed Posts: Read + interactions]
        PUBLIC_POST[Public Posts: Read + interactions]
        PRIVATE_POST[Private Account Posts: Hidden without follow]
    end

    OWNER --> OWN_POST
    FOLLOWER --> FOLLOWED_POST
    PUBLIC --> PUBLIC_POST
    BLOCKED -.->|Denied| PRIVATE_POST
```

### Data Protection Measures

1. **Encryption at Rest**
   - AES-256 for sensitive database columns (email, phone)
   - Server-side encryption for S3 objects
   - Key rotation every 90 days

2. **Encryption in Transit**
   - TLS 1.3 for all external communication
   - mTLS for inter-service communication
   - Certificate pinning for mobile apps

3. **End-to-End Encryption (Messaging)**
   - Signal Protocol: X3DH for initial key exchange
   - Double Ratchet Algorithm for message encryption
   - Post-quantum Kyber prekeys for forward-looking security

4. **Data Minimization**
   - GPS metadata stripped from uploaded images
   - Analytics data aggregated and anonymized
   - Personal data deleted after account deletion

### Security Headers

```
Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline'
X-Content-Type-Options: nosniff
X-Frame-Options: DENY
X-XSS-Protection: 1; mode=block
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: geolocation=(), microphone=(), camera=()
```

### Audit Logging

All security-relevant events are logged to an immutable audit trail:

```
{
  "event_id": "audit-uuid",
  "event_type": "LOGIN_SUCCESS|LOGIN_FAILURE|TOKEN_REVOKED|...",
  "user_id": "user-uuid",
  "ip_address": "hashed-ip",
  "user_agent": "client-info",
  "resource": "affected-resource",
  "action": "performed-action",
  "timestamp": "ISO-8601",
  "correlation_id": "request-trace-id"
}
```

---

## Performance Targets

### Latency SLAs (p99)

| Operation | Target | Notes |
|-----------|--------|-------|
| Authentication (login) | < 200ms | Including DB lookup and token generation |
| Feed retrieval | < 300ms | First page, cached feed < 100ms |
| Post creation | < 500ms | Including media processing initiation |
| Message send (WebSocket) | < 100ms | Server receipt to recipient delivery |
| Search query | < 300ms | Full-text search across indices |
| Profile load | < 150ms | Including follower counts |
| Notification fetch | < 100ms | Paginated notification list |

### Throughput Requirements

| Metric | Target |
|--------|--------|
| API Gateway RPS | 50,000 requests/second |
| WebSocket connections | 1M concurrent per gateway instance |
| Kafka throughput | 100,000 events/second per partition |
| Feed pre-computation | 10M users/hour |
| Media uploads | 10,000 concurrent uploads |

### Scalability Patterns

```mermaid
flowchart LR
    subgraph "Read Scaling"
        RR1[Read Replica 1]
        RR2[Read Replica 2]
        RR3[Read Replica N]
        PRIMARY[(Primary)]
        PRIMARY --> RR1 & RR2 & RR3
    end

    subgraph "Write Scaling"
        SHARD1[(Shard 1<br/>users 1-1M)]
        SHARD2[(Shard 2<br/>users 1M-2M)]
        SHARD3[(Shard N<br/>users N-M)]
    end

    subgraph "Service Scaling"
        POD1[Pod 1]
        POD2[Pod 2]
        POD3[Pod N]
        LB[Service Load Balancer]
        LB --> POD1 & POD2 & POD3
    end
```

### Caching Strategy

| Data Type | TTL | Cache Location | Invalidation |
|-----------|-----|----------------|--------------|
| User profiles | 5 min | Redis | Write-through |
| Feed pages | 1 min | Redis | Event-driven refresh |
| Follower counts | 60 sec | Redis | Increment on follow/unfollow |
| Session data | 24 hr | Redis | TTL expiry |
| Media URLs | 1 year | CDN | Explicit purge |
| Search index | N/A | Elasticsearch | Near real-time (10s) |

---

## Testing Strategy

### Testing Pyramid

```mermaid
graph TB
    E2E[End-to-End Tests<br/>Critical user journeys]
    INT[Integration Tests<br/>Service interactions, API contracts]
    UNIT[Unit Tests<br/>Business logic, algorithms]
    
    E2E --> |5%| INT
    INT --> |25%| UNIT
    UNIT --> |70%| BASE[Foundation]
```

### Test Categories

#### Unit Tests

- **Scope**: Individual functions, algorithms, data transformations
- **Coverage Target**: 80% line coverage for new code
- **Frameworks**: Jest (Node.js), pytest (Python), JUnit (Java)
- **Focus Areas**:
  - Ranking algorithms (feed, reels recommendation)
  - Encryption/decryption logic
  - Validation functions
  - Business rule enforcement

#### Integration Tests

- **Scope**: Service-to-service communication, database interactions
- **Test Doubles**: Mock external services (OAuth providers, push notification services)
- **Database**: Use test containers with PostgreSQL, Redis
- **Focus Areas**:
  - API contract validation
  - Event publishing/consuming
  - Database transactions
  - Cache behavior

#### Property-Based Tests

- **Framework**: fast-check (JavaScript), hypothesis (Python)
- **Configuration**: Minimum 100 iterations per property
- **Scope**: All correctness properties defined in this document
- **Generators**: Custom generators for domain entities (users, posts, messages)

```javascript
// Example property test configuration
fc.configureGlobal({
  numRuns: 100,
  seed: Date.now()
});

// Property test example
test('Property 14: Follow Atomicity', () => {
  fc.assert(
    fc.property(
      fc.record({
        follower: arbitraryUser(),
        followee: arbitraryPublicUser()
      }),
      ({ follower, followee }) => {
        // Setup: Create users
        // Action: Follow
        // Assert: Both relationship and counts updated atomically
      }
    )
  );
});
```

#### End-to-End Tests

- **Scope**: Critical user journeys
- **Environment**: Staging with production-like infrastructure
- **Examples**:
  - User registration → profile setup → first post
  - User A follows user B → sees B's posts in feed
  - User A sends message → User B receives in real-time
  - User uploads reel → transcoding → appears in feed

### Performance Testing

| Test Type | Tool | Target |
|-----------|------|--------|
| Load testing | k6, Gatling | 2x expected peak traffic |
| Stress testing | k6 | Find breaking point |
| Soak testing | k6 | 24-hour sustained load |
| Chaos testing | Chaos Monkey | Service failure resilience |

### Test Data Management

```
Test Environments:
├── CI (ephemeral)
│   ├── Isolated databases per test suite
│   ├── Mocked external services
│   └── Fast feedback (< 10 min)
│
├── Staging (persistent)
│   ├── Production-like data (anonymized)
│   ├── Real external service sandboxes
│   └── Performance benchmark baseline
│
└── Production
    ├── Smoke tests after deployment
    ├── Synthetic monitoring
    └── Feature flag-driven rollout
```


---

## Observability Architecture

### Three Pillars

```mermaid
flowchart TB
    subgraph "Metrics"
        PROM[Prometheus<br/>Time-series metrics]
        GRAF[Grafana<br/>Dashboards]
        ALERT[Alertmanager<br/>Alerting]
    end

    subgraph "Logging"
        FLUENT[Fluentd<br/>Log collection]
        ES_LOG[Elasticsearch<br/>Log storage]
        KIBANA[Kibana<br/>Log search]
    end

    subgraph "Tracing"
        OTEL[OpenTelemetry<br/>Trace collection]
        JAEGER[Jaeger<br/>Distributed tracing]
        TRACE[Trace analysis]
    end

    PROM --> GRAF
    GRAF --> ALERT
    FLUENT --> ES_LOG --> KIBANA
    OTEL --> JAEGER --> TRACE
```

### Key Metrics

#### Service Health Metrics

```yaml
# RED metrics (Rate, Errors, Duration)
- http_requests_total{service, endpoint, method, status}
- http_request_duration_seconds{service, endpoint, method, quantile}
- http_request_errors_total{service, endpoint, error_type}

# Utilization metrics
- process_cpu_seconds_total{service}
- process_resident_memory_bytes{service}
- go_goroutines{service}  # or equivalent for other languages

# Saturation metrics
- db_connection_pool_used{service}
- db_connection_pool_max{service}
- redis_connection_pool_used{service}
- kafka_consumer_lag{consumer_group, topic, partition}
```

#### Business Metrics

```yaml
# User activity
- active_users_daily_total
- messages_sent_total
- posts_created_total
- reels_uploaded_total
- follows_created_total

# Engagement
- feed_impressions_total
- post_likes_total
- reel_views_total
- notification_sent_total

# Platform health
- signup_conversion_rate
- user_retention_day_1
- user_retention_day_7
- user_retention_day_30
```

### Alerting Rules

```yaml
groups:
  - name: service_health
    rules:
      - alert: HighErrorRate
        expr: rate(http_request_errors_total[5m]) / rate(http_requests_total[5m]) > 0.01
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "Error rate exceeds 1%"
          
      - alert: HighLatencyP99
        expr: histogram_quantile(0.99, rate(http_request_duration_seconds_bucket[5m])) > 2
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "P99 latency exceeds 2 seconds"

      - alert: ServiceDown
        expr: up{job="service"} == 0
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Service {{ $labels.job }} is down"

      - alert: DatabaseConnectionPoolExhausted
        expr: db_connection_pool_used / db_connection_pool_max > 0.9
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "Database connection pool > 90% utilized"

      - alert: KafkaConsumerLag
        expr: kafka_consumer_lag > 10000
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Consumer group {{ $labels.consumer_group }} lagging"
```

### Distributed Tracing

All requests carry trace context:

```
Trace Context Headers:
  traceparent: 00-{trace-id}-{parent-id}-{flags}
  tracestate: vendor-specific tracing info

Propagation:
  HTTP requests → W3C Trace Context
  gRPC → OpenTelemetry gRPC propagator
  Kafka → Trace context in message headers
```

---

## Deployment Architecture

### Container Orchestration

```yaml
# Kubernetes deployment example
apiVersion: apps/v1
kind: Deployment
metadata:
  name: feed-service
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate:
      maxSurge: 1
      maxUnavailable: 0
  selector:
    matchLabels:
      app: feed-service
  template:
    spec:
      containers:
        - name: feed-service
          image: social-platform/feed-service:v1.2.3
          ports:
            - containerPort: 8080
          resources:
            requests:
              cpu: 500m
              memory: 512Mi
            limits:
              cpu: 2000m
              memory: 2Gi
          livenessProbe:
            httpGet:
              path: /health
              port: 8080
            initialDelaySeconds: 10
            periodSeconds: 10
          readinessProbe:
            httpGet:
              path: /ready
              port: 8080
            initialDelaySeconds: 5
            periodSeconds: 5
          env:
            - name: DATABASE_URL
              valueFrom:
                secretKeyRef:
                  name: feed-service-secrets
                  key: database-url
```

### Multi-Region Deployment

```mermaid
graph TB
    subgraph "US-East"
        USE_API[API Gateway]
        USE_SVC[Services]
        USE_DB[(DB Primary)]
        USE_REDIS[(Redis)]
    end

    subgraph "US-West"
        USW_API[API Gateway]
        USW_SVC[Services]
        USW_DB[(DB Replica)]
        USW_REDIS[(Redis)]
    end

    subgraph "EU-West"
        EU_API[API Gateway]
        EU_SVC[Services]
        EU_DB[(DB Replica)]
        EU_REDIS[(Redis)]
    end

    DNS[DNS Load Balancer] --> USE_API & USW_API & EU_API
    USE_DB -.->|Async Replication| USW_DB
    USE_DB -.->|Async Replication| EU_DB
```

### CI/CD Pipeline

```mermaid
flowchart LR
    PR[Pull Request] --> LINT[Lint + Unit Tests]
    LINT --> BUILD[Build Container Image]
    BUILD --> SCAN[Security Scan]
    SCAN --> STAGING[Deploy to Staging]
    STAGING --> E2E[E2E Tests]
    E2E --> CANARY[Canary 5%]
    CANARY -->|Metrics OK| FULL[Full Rollout]
    CANARY -->|Metrics Bad| ROLLBACK[Auto Rollback]
```

---

## Technology Stack Summary

| Layer | Technology | Purpose |
|-------|------------|---------|
| **API Gateway** | Kong / Envoy | Rate limiting, auth, routing |
| **WebSocket Gateway** | Custom Go/Rust | Real-time connections, pub/sub |
| **Services** | Go, Node.js, Python | Domain services |
| **RPC** | gRPC | Inter-service communication |
| **Message Queue** | Apache Kafka | Event streaming |
| **Primary DB** | PostgreSQL 15 | Transactional data |
| **Cache** | Redis Cluster | Hot data, sessions, pub/sub |
| **Search** | Elasticsearch 8 | Full-text search, analytics |
| **Object Store** | S3 / MinIO | Media storage |
| **CDN** | CloudFront / Cloudflare | Global media delivery |
| **Monitoring** | Prometheus + Grafana | Metrics and dashboards |
| **Logging** | ELK Stack | Centralized logging |
| **Tracing** | OpenTelemetry + Jaeger | Distributed tracing |
| **Orchestration** | Kubernetes | Container orchestration |
| **Service Mesh** | Istio / Linkerd | mTLS, traffic management |
| **Secrets** | HashiCorp Vault | Secret management |
| **CI/CD** | GitHub Actions / ArgoCD | Build and deployment |

---

## Future Considerations

### Scalability Roadmap

1. **Phase 1 (0-1M users)**: Single-region, basic caching, manual scaling
2. **Phase 2 (1M-10M users)**: Multi-region read replicas, Redis Cluster, auto-scaling
3. **Phase 3 (10M-100M users)**: Database sharding, global CDN, edge compute
4. **Phase 4 (100M+ users)**: Multi-active regions, advanced caching, ML-powered optimization

### Feature Roadmap Integration

- **AI Content Moderation**: Real-time content classification using ML models
- **Personalized Recommendations**: Deep learning models for feed and reels ranking
- **Live Streaming**: Real-time video streaming with WebRTC
- **Creator Monetization**: Payment processing, subscription management
- **Advanced Analytics**: Real-time dashboards, audience insights
