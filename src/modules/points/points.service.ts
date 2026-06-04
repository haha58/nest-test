import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PointChangeType, PointSourceType } from '@generated/prisma/client';
import { PrismaService } from '@app-prisma/prisma.service';
import { AddPointsDto } from './dto/add-points.dto';
import { DeductPointsDto } from './dto/deduct-points.dto';
import { EarnOrderPointsDto } from './dto/earn-order-points.dto';
import { FindPointRecordsDto } from './dto/find-point-records.dto';

const pointsRecordSelect = {
  id: true,
  userId: true,
  type: true,
  sourceType: true,
  sourceId: true,
  requestId: true,
  points: true,
  balanceAfter: true,
  remark: true,
  createdAt: true,
};

@Injectable()
export class PointsService {
  constructor(private readonly prisma: PrismaService) {}

  async getBalance(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
        deletedAt: null,
      },
      select: {
        id: true,
        pointsBalance: true,
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      userId: user.id,
      balance: user.pointsBalance,
    };
  }

  async findRecords(query: FindPointRecordsDto) {
    return this.getHistory(query);
  }

  async getHistory(query: FindPointRecordsDto) {
    await this.ensureActiveUser(query.userId);

    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? 10;
    const skip = (page - 1) * pageSize;
    const where = {
      userId: query.userId,
      ...(query.sourceType ? { sourceType: query.sourceType } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.pointsRecord.findMany({
        where,
        select: pointsRecordSelect,
        skip,
        take: pageSize,
        orderBy: {
          createdAt: 'desc',
        },
      }),
      this.prisma.pointsRecord.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      pageSize,
    };
  }

  async earnByOrder(dto: EarnOrderPointsDto) {
    const points = Math.floor(dto.amount * 10);

    if (points <= 0) {
      throw new BadRequestException('Points must be greater than 0');
    }

    return this.addPoints({
      userId: dto.userId,
      points,
      sourceType: PointSourceType.ORDER,
      sourceId: String(dto.orderId),
      remark: '订单创建成功奖励积分',
    });
  }

  async addPoints(dto: AddPointsDto) {
    this.assertPositivePoints(dto.points);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: {
            id: dto.userId,
            deletedAt: null,
          },
          select: {
            id: true,
          },
        });

        if (!user) {
          throw new NotFoundException('User not found');
        }

        const updatedUser = await tx.user.update({
          where: {
            id: dto.userId,
          },
          data: {
            pointsBalance: {
              increment: dto.points,
            },
          },
          select: {
            pointsBalance: true,
          },
        });

        const record = await tx.pointsRecord.create({
          data: {
            userId: dto.userId,
            type: PointChangeType.EARN,
            sourceType: dto.sourceType,
            sourceId: dto.sourceId,
            requestId: dto.requestId,
            points: dto.points,
            balanceAfter: updatedUser.pointsBalance,
            remark: dto.remark,
          },
          select: pointsRecordSelect,
        });

        return {
          userId: dto.userId,
          points: dto.points,
          balanceAfter: updatedUser.pointsBalance,
          record,
        };
      });
    } catch (error) {
      this.throwConflictOnUniqueConstraint(error);
      throw error;
    }
  }

  async deductPoints(dto: DeductPointsDto) {
    this.assertPositivePoints(dto.points);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.findUnique({
          where: {
            id: dto.userId,
            deletedAt: null,
          },
          select: {
            id: true,
            pointsBalance: true,
          },
        });

        if (!user) {
          throw new NotFoundException('User not found');
        }

        if (user.pointsBalance < dto.points) {
          throw new BadRequestException('Insufficient points');
        }

        const updateResult = await tx.user.updateMany({
          where: {
            id: dto.userId,
            deletedAt: null,
            pointsBalance: {
              gte: dto.points,
            },
          },
          data: {
            pointsBalance: {
              decrement: dto.points,
            },
          },
        });

        if (updateResult.count === 0) {
          throw new BadRequestException('Insufficient points');
        }

        const updatedUser = await tx.user.findUnique({
          where: {
            id: dto.userId,
          },
          select: {
            pointsBalance: true,
          },
        });

        if (!updatedUser) {
          throw new NotFoundException('User not found');
        }

        const record = await tx.pointsRecord.create({
          data: {
            userId: dto.userId,
            type: PointChangeType.DEDUCT,
            sourceType: PointSourceType.REDEEM,
            sourceId: dto.sourceId,
            requestId: dto.requestId,
            points: dto.points,
            balanceAfter: updatedUser.pointsBalance,
            remark: dto.remark,
          },
          select: pointsRecordSelect,
        });

        return {
          userId: dto.userId,
          points: dto.points,
          balanceAfter: updatedUser.pointsBalance,
          record,
        };
      });
    } catch (error) {
      this.throwConflictOnUniqueConstraint(error);
      throw error;
    }
  }

  private async ensureActiveUser(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: {
        id: userId,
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

  private assertPositivePoints(points: number) {
    if (points <= 0) {
      throw new BadRequestException('Points must be greater than 0');
    }
  }

  private throwConflictOnUniqueConstraint(error: unknown): never | void {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      typeof error.code === 'string' &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('Duplicated points operation');
    }
  }
}
