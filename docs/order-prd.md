# 订单模块需求

## 字段

- id: 自增主键
- orderNo: 订单号，唯一，格式 ORD + 时间戳
- userId: 关联用户 ID（外键）
- totalAmount: 订单总金额（Decimal，精度 10，小数 2 位）
- status: 枚举 PENDING | PAID | SHIPPED | COMPLETED | CANCELLED，默认 PENDING
- remark: 备注，可为空
- createdAt、updatedAt

## 接口

- POST /api/orders：创建订单
- GET /api/orders：获取列表（分页）
- GET /api/orders/:id：获取详情
- PATCH /api/orders/:id/status：更新状态
- DELETE /api/orders/:id：取消订单（只有 PENDING 状态可以取消）
