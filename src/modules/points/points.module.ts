import { Module } from '@nestjs/common';
import { RolesGuard } from '@common/guards/roles.guard';
import { PrismaModule } from '@app-prisma/prisma.module';
import { PointsController } from './points.controller';
import { PointsService } from './points.service';

@Module({
  imports: [PrismaModule],
  controllers: [PointsController],
  providers: [PointsService, RolesGuard],
  exports: [PointsService],
})
export class PointsModule {}
