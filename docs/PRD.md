# 用户管理模块需求文档

## 数据字段

| 字段 | 类型 | 说明 |
|------|------|------|
| id | 自增整数 | 主键 |
| username | 字符串 | 用户名，唯一，3～20 个字符 |
| email | 字符串 | 邮箱，唯一 |
| password | 字符串 | 密码，存储时必须用 bcrypt 加密，salt rounds = 10 |
| role | 枚举 | USER \| ADMIN，默认 USER |
| isActive | 布尔 | 是否激活，默认 true |
| createdAt | 时间 | 创建时间，自动生成 |
| updatedAt | 时间 | 更新时间，自动更新 |
| deletedAt | 时间（可空）| 软删除时间，null 表示未删除 |

## 接口列表

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/users | 创建用户（注册） |
| GET | /api/users | 获取用户列表（分页 + username 搜索） |
| GET | /api/users/:id | 获取单个用户详情 |
| PATCH | /api/users/:id | 更新用户信息 |
| DELETE | /api/users/:id | 软删除用户 |

## 业务规则

- 密码存储前必须用 bcrypt 加密，salt rounds = 10
- 所有查询的返回值必须排除 password 字段
- 软删除：DELETE 接口只更新 deletedAt 字段，不真正删除记录
- 查询列表时自动过滤 deletedAt 不为 null 的记录
- 分页：默认第 1 页，每页 10 条
- 返回格式统一：{ code: 0, data: any, message: "ok" }
- 所有接口加 Swagger 注解

## 技术约束

- ORM：Prisma
- 参数校验：class-validator
- 异常类：使用 NestJS 内置异常类