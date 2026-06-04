# 用户积分系统 PRD

## 1. 需求决策

| 问题 | 最终决策 |
| --- | --- |
| 用户查自己的积分是否依赖登录鉴权 | 先预留“查自己”的语义，等登录/鉴权接入后从登录态取 `userId` |
| 下单成功发积分时机 | 创建订单成功时发积分，不等 `PAID` |
| 是否防重复发放 | 需要，同一个 `sourceType + sourceId` 只能发放一次 |
| 金额转积分如何取整 | `Math.floor(amount * 10)`，向下取整 |
| 积分是否允许为负 | 不允许，扣减时余额不足直接失败 |
| 评价、邀请是否本期实现 | 本期只预留 `sourceType`，不实现评价/邀请触发逻辑 |
| 积分是否过期 | 本期不做过期，后续可扩展 `expiredAt` |
| 扣减接口是否幂等 | 需要，支持 `requestId` 或 `sourceId` 防重复扣减 |

## 2. 功能列表

### 2.1 积分账户

- 每个用户有一个积分账户
- 记录当前积分余额
- 首次发生积分变动时自动创建

### 2.2 积分记录

- 每次积分增加或扣减都生成流水
- 记录来源、数量、变动后余额
- 积分流水不可删除

### 2.3 积分查询

- 查询当前用户积分余额
- 查询当前用户积分明细
- 鉴权接入后从登录态获取 `userId`

### 2.4 下单发放积分

- 创建订单成功后自动发放积分
- 发放规则：`1 元 = 10 积分`
- 积分计算：`Math.floor(orderAmount * 10)`
- 同一订单只能发放一次

### 2.5 积分扣减

- 提供扣减接口
- 用于优惠券兑换前扣减积分
- 本期不实现优惠券兑换本身
- 扣减必须校验余额充足
- 支持幂等，避免重复扣减

## 3. 数据字段

### 3.1 PointAccount

积分账户表。

```prisma
model PointAccount {
  id        Int      @id @default(autoincrement())
  userId    Int      @unique
  balance   Int      @default(0)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | Int | 主键 |
| `userId` | Int | 用户 ID，唯一 |
| `balance` | Int | 当前积分余额，默认 0 |
| `createdAt` | DateTime | 创建时间 |
| `updatedAt` | DateTime | 更新时间 |

### 3.2 PointRecord

积分流水表。

```prisma
model PointRecord {
  id           Int             @id @default(autoincrement())
  userId       Int
  type         PointChangeType
  sourceType   PointSourceType
  sourceId     String?
  requestId    String?
  points       Int
  balanceAfter Int
  remark       String?
  createdAt    DateTime        @default(now())

  @@index([userId])
  @@unique([sourceType, sourceId])
  @@unique([requestId])
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `id` | Int | 主键 |
| `userId` | Int | 用户 ID |
| `type` | PointChangeType | 积分变动类型 |
| `sourceType` | PointSourceType | 来源类型 |
| `sourceId` | String? | 来源业务 ID，例如订单 ID |
| `requestId` | String? | 幂等请求 ID |
| `points` | Int | 本次变动积分，正整数 |
| `balanceAfter` | Int | 变动后的积分余额 |
| `remark` | String? | 备注 |
| `createdAt` | DateTime | 创建时间 |

### 3.3 枚举

```prisma
enum PointChangeType {
  EARN
  DEDUCT
}

enum PointSourceType {
  ORDER
  REVIEW
  INVITE
  REDEEM
  MANUAL
}
```

## 4. 接口列表

基础路径：

```text
/api/points
```

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/points/balance` | 查询积分余额 |
| `GET` | `/api/points/records` | 查询积分明细 |
| `POST` | `/api/points/earn/order` | 下单成功发放积分 |
| `POST` | `/api/points/deduct` | 扣减积分 |

### 4.1 查询积分余额

```http
GET /api/points/balance
```

当前未接鉴权时可临时传：

```ts
{
  userId: number;
}
```

响应：

```ts
{
  userId: 1,
  balance: 1200
}
```

### 4.2 查询积分明细

```http
GET /api/points/records
```

请求参数：

```ts
{
  userId: number;
  page?: number;
  pageSize?: number;
  sourceType?: PointSourceType;
}
```

响应：

```ts
{
  items: PointRecord[],
  total: number,
  page: number,
  pageSize: number
}
```

### 4.3 下单成功发放积分

```http
POST /api/points/earn/order
```

请求体：

```ts
{
  userId: number;
  orderId: number;
  amount: number;
}
```

业务规则：

```ts
points = Math.floor(amount * 10)
```

同一订单只允许发放一次：

```text
sourceType = ORDER
sourceId = orderId
```

响应：

```ts
{
  userId: 1,
  points: 999,
  balanceAfter: 1999
}
```

### 4.4 扣减积分

```http
POST /api/points/deduct
```

请求体：

```ts
{
  userId: number;
  points: number;
  requestId?: string;
  sourceId?: string;
  remark?: string;
}
```

业务规则：

- `points` 必须大于 0
- 余额不足抛异常
- `requestId` 或 `sourceId` 用于防重复扣减

响应：

```ts
{
  userId: 1,
  points: 500,
  balanceAfter: 1500
}
```

## 5. 边界条件

1. 用户不存在：返回 `404`
2. 用户已软删除：不允许发放或扣减积分
3. 积分账户不存在：首次发放或扣减前自动创建
4. 订单金额小于等于 0：不发放，返回 `400`
5. 计算后积分为 0：不发放，返回 `400`
6. 同一订单重复发放：返回 `409`
7. 扣减积分小于等于 0：返回 `400`
8. 余额不足：返回 `400`
9. 重复扣减请求：根据 `requestId` 或 `sourceId` 返回已有结果或 `409`
10. 积分余额不能为负
11. 积分流水不可删除
12. 本期不处理积分过期
13. 本期不实现评价、邀请自动发放，只预留来源类型

## 6. 建议模块结构

```text
src/modules/points/
  points.module.ts
  points.controller.ts
  points.service.ts
  dto/
    earn-order-points.dto.ts
    deduct-points.dto.ts
    find-point-records.dto.ts
```

订单模块创建订单成功后可调用：

```ts
pointsService.earnByOrder(userId, orderId, amount);
```
