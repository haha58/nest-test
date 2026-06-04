import { Injectable } from '@nestjs/common';
import { OrderStatus } from '@generated/prisma/client';
import { PrismaService } from '@app-prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';
import { FindOrdersDto } from './dto/find-orders.dto';

const orderSelect = {
  id: true,
  orderNo: true,
  userId: true,
  totalAmount: true,
  status: true,
  remark: true,
  createdAt: true,
  updatedAt: true,
};

@Injectable()
export class OrderService {
  constructor(private readonly prisma: PrismaService) {}

  private generateOrderNo(): string {
    return `ORD${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  }

  async create(createOrderDto: CreateOrderDto) {
    const user = await this.prisma.user.findFirst({
      where: {
        id: createOrderDto.userId,
        deletedAt: null,
      },
    });

    if (!user) {
      throw new Error('User not found');
    }

    const orderNo = this.generateOrderNo();

    return this.prisma.order.create({
      data: {
        orderNo,
        userId: createOrderDto.userId,
        totalAmount: createOrderDto.totalAmount,
        remark: createOrderDto.remark,
        status: OrderStatus.PENDING,
      },
      select: orderSelect,
    });
  }

  async findAll(query: FindOrdersDto) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 10));
    const skip = (page - 1) * pageSize;

    const where: {
      userId?: number;
      status?: OrderStatus;
    } = {};

    if (query.userId !== undefined) {
      where.userId = query.userId;
    }

    if (query.status !== undefined) {
      where.status = query.status;
    }

    try {
      const [items, total] = await this.prisma.$transaction([
        this.prisma.order.findMany({
          where,
          select: orderSelect,
          skip,
          take: pageSize,
          orderBy: {
            id: 'desc',
          },
        }),
        this.prisma.order.count({ where }),
      ]);

      // 这里用 $transaction 的目的通常是：分页查询 items 和总数 total 希望属于同一次逻辑查询。

      // const [items, total] = await this.prisma.$transaction([
      //   this.prisma.order.findMany(...),
      //   this.prisma.order.count({ where }),
      // ]);
      // 主要原因有两个：

      // 避免列表和总数明显不一致
      // 如果不用事务：

      // const items = await this.prisma.order.findMany(...)
      // const total = await this.prisma.order.count(...)
      // 两次查询之间，可能刚好有人新增/删除订单，导致：

      // items 查到 10 条
      // total 却统计成另一个时间点的数量
      // 事务的意图是让它们更接近“同一批数据”。

      // 把两个查询作为一个整体执行
      // 虽然这里都是读操作，不涉及回滚写入，但 $transaction([...]) 可以表达：
      // findMany 和 count 是同一组查询，结果一起返回。

      // 不过要注意一点：事务不一定在所有数据库默认隔离级别下都保证完全一致快照。比如 PostgreSQL 默认 READ COMMITTED 下，事务内两条 SELECT 仍可能看到不同提交点的数据。MySQL InnoDB 默认 REPEATABLE READ 通常更接近一致快照。

      // 所以这里用事务是合理的分页写法，但不是绝对必须。

      // 如果业务不要求强一致，也可以直接写：

      // const [items, total] = await Promise.all([
      //   this.prisma.order.findMany({
      //     where,
      //     select: orderSelect,
      //     skip,
      //     take: pageSize,
      //     orderBy: { id: 'desc' },
      //   }),
      //   this.prisma.order.count({ where }),
      // ]);
      // 区别是：

      // $transaction：表达同一组数据库操作，可能获得更好的一致性语义
      // Promise.all：并发执行，通常更快一点，但没有事务语义
      // 在后台订单列表这种场景，用 $transaction 是常见且可以接受的写法。

      //       这里的 findAll 现在没有用事务，用的是 Promise.all：

      // const [items, total] = await Promise.all([
      //   this.prisma.user.findMany(...),
      //   this.prisma.user.count({ where }),
      // ]);
      // 原因是这两个操作都是只读查询：

      // findMany：查当前页用户列表
      // count：查符合条件的总数
      // 它们之间没有写入，也没有前后依赖，所以不一定需要事务。用 Promise.all 可以让两个查询并发执行，通常比 $transaction([...]) 更快一点。

      // 如果这里改成事务：

      // const [items, total] = await this.prisma.$transaction([
      //   this.prisma.user.findMany(...),
      //   this.prisma.user.count({ where }),
      // ]);
      // 它的理由会是：希望 items 和 total 更像是同一次分页查询的结果，减少并发新增/删除用户时出现列表和总数不一致的概率。

      // 但这里用 Promise.all 也说得通，因为后台用户列表一般不要求特别强的一致性。就算用户在两次查询之间新增或删除，最多是 total 和当前页短暂不完全匹配，刷新后就正常了。

      // 所以结论是：

      // 订单列表用事务：可能更关注分页结果和总数的一致性
      // 用户列表用 Promise.all：只读、无依赖、性能更直接
      return {
        items,
        total,
        page,
        pageSize,
      };
    } catch {
      throw new Error('Failed to fetch orders');
    }
  }

  async findOne(id: number) {
    const order = await this.prisma.order.findFirst({
      where: {
        id,
      },
      select: orderSelect,
    });

    if (!order) {
      throw new Error('Order not found');
    }

    return order;
  }

  async updateStatus(id: number, status: OrderStatus) {
    const order = await this.prisma.order.findFirst({
      where: { id },
    });

    if (!order) {
      throw new Error('Order not found');
    }

    return this.prisma.order.update({
      where: {
        id,
      },
      data: {
        status,
      },
      select: orderSelect,
    });
  }

  async cancel(id: number) {
    const order = await this.prisma.order.findFirst({
      where: { id },
    });

    if (!order) {
      throw new Error('Order not found');
    }

    if (order.status !== OrderStatus.PENDING) {
      throw new Error('Only pending orders can be cancelled');
    }

    return this.prisma.order.update({
      where: {
        id,
      },
      data: {
        status: OrderStatus.CANCELLED,
      },
      select: orderSelect,
    });
  }
}
