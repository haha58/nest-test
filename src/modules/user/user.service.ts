import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '@app-prisma/prisma.service';
import { CreateUserDto } from './dto/create-user.dto';
import { FindUsersDto } from './dto/find-users.dto';
import { UpdateUserDto } from './dto/update-user.dto';

const PASSWORD_SALT_ROUNDS = 10;

const userSelect = {
  id: true,
  username: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
};

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  async create(createUserDto: CreateUserDto) {
    await this.ensureUsernameOrEmailAvailable(
      createUserDto.username,
      createUserDto.email,
    );

    let password: string;
    try {
      password = await bcrypt.hash(
        createUserDto.password,
        PASSWORD_SALT_ROUNDS,
      );
    } catch {
      throw new Error('Failed to hash password');
    }

    try {
      return await this.prisma.user.create({
        data: {
          username: createUserDto.username,
          email: createUserDto.email,
          password,
          role: createUserDto.role,
          isActive: createUserDto.isActive,
        },
        select: userSelect,
      });
    } catch (error) {
      this.throwConflictOnUniqueConstraint(error);
      throw error;
    }
  }

  async findAll(query: FindUsersDto) {
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 10));
    const skip = (page - 1) * pageSize;
    const username = query.username?.trim();

    const where = {
      deletedAt: null,
      ...(username && username.length > 0
        ? {
            username: {
              contains: username,
              mode: 'insensitive' as const,
            },
          }
        : {}),
    };

    try {
      //为什么不能用事务
      // Promise.all 在这里执行的是两个只读查询：

      // 获取用户列表 (findMany)
      // 获取总数量 (count)
      // 事务（Transaction）主要用于：

      // 写操作：INSERT、UPDATE、DELETE
      // 保证多个相关写操作的一致性
      // 回滚机制：当某个操作失败时撤销所有操作
      // 当前场景的特点

      // const [items, total] = await Promise.all([
      //   this.prisma.user.findMany({
      //     // 获取用户列表
      //   }),
      //   this.prisma.user.count({
      //     // 获取总数
      //   })
      // ]);
      // 这两个操作都是：

      // 只读操作，不会修改数据库
      // 独立的查询，彼此之间没有依赖关系
      // 可以并行执行，提高性能
      // 为什么要用 Promise.all
      // 使用 Promise.all 的好处：

      // 并发执行：两个查询同时进行，而不是顺序执行
      // 性能优化：减少总体查询时间
      // 数据一致性：虽然查询是并发的，但获取的是同一时间点的数据快照
      // 事务适用场景
      // 事务适用于这样的场景：

      // // 事务适用于需要原子性的写操作
      // await this.prisma.$transaction(async (tx) => {
      //   await tx.user.update({ /* 更新用户 */ });
      //   await tx.order.create({ /* 创建订单 */ });
      //   await tx.pointsRecord.create({ /* 创建积分记录 */ });
      // });

      const [items, total] = await Promise.all([
        this.prisma.user.findMany({
          where,
          select: userSelect,
          skip,
          take: pageSize,
          orderBy: {
            id: 'desc',
          },
        }),
        this.prisma.user.count({ where }),
      ]);

      return {
        items,
        total,
        page,
        pageSize,
      };
    } catch {
      throw new Error('Failed to fetch users');
    }
  }

  async findOne(id: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id,
        deletedAt: null,
      },
      select: userSelect,
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    await this.ensureUserExists(id);

    if (updateUserDto.username || updateUserDto.email) {
      await this.ensureUsernameOrEmailAvailable(
        updateUserDto.username,
        updateUserDto.email,
        id,
      );
    }

    const data: {
      username?: string;
      email?: string;
      password?: string;
      role?: UpdateUserDto['role'];
      isActive?: boolean;
    } = {};

    if (updateUserDto.username !== undefined) {
      data.username = updateUserDto.username;
    }

    if (updateUserDto.email !== undefined) {
      data.email = updateUserDto.email;
    }

    if (updateUserDto.password !== undefined) {
      try {
        data.password = await bcrypt.hash(
          updateUserDto.password,
          PASSWORD_SALT_ROUNDS,
        );
      } catch {
        throw new Error('Failed to hash password');
      }
    }

    if (updateUserDto.role !== undefined) {
      data.role = updateUserDto.role;
    }

    if (updateUserDto.isActive !== undefined) {
      data.isActive = updateUserDto.isActive;
    }

    try {
      return await this.prisma.user.update({
        where: {
          id,
        },
        data,
        select: userSelect,
      });
    } catch (error) {
      this.throwConflictOnUniqueConstraint(error);
    }
  }

  async remove(id: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id,
        deletedAt: null,
      },
      select: {
        id: true,
        deletedAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.deletedAt !== null) {
      throw new ConflictException('User already deleted');
    }

    try {
      return this.prisma.user.update({
        where: {
          id,
        },
        data: {
          deletedAt: new Date(),
        },
        select: userSelect,
      });
    } catch {
      throw new Error('Failed to delete user');
    }
  }

  private async ensureUserExists(id: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id,
        deletedAt: null,
      },
      select: {
        id: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }
  }

  private async ensureUsernameOrEmailAvailable(
    username?: string,
    email?: string,
    excludedUserId?: number,
  ) {
    let duplicatedUser: {
      username: string;
      email: string;
    } | null = null;

    if (username) {
      duplicatedUser = await this.prisma.user.findUnique({
        where: {
          username,
          ...(excludedUserId ? { NOT: { id: excludedUserId } } : {}),
        },
        select: {
          username: true,
          email: true,
        },
      });
    }

    if (!duplicatedUser && email) {
      duplicatedUser = await this.prisma.user.findUnique({
        where: {
          email,
          ...(excludedUserId ? { NOT: { id: excludedUserId } } : {}),
        },
        select: {
          username: true,
          email: true,
        },
      });
    }

    if (!duplicatedUser) {
      return;
    }

    if (username && duplicatedUser.username === username) {
      throw new ConflictException('Username already exists');
    }

    if (email && duplicatedUser.email === email) {
      throw new ConflictException('Email already exists');
    }

    throw new ConflictException('User already exists');
  }

  private throwConflictOnUniqueConstraint(error: unknown): never | void {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'string' &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('Username or email already exists');
    }
  }
}
