import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { OrderModule } from '@modules/order/order.module';
import { PointsModule } from '@modules/points/points.module';
import { UserModule } from '@modules/user/user.module';
import { PrismaModule } from '@app-prisma/prisma.module';

@Module({
  imports: [
    // 初始化配置模块，启用环境变量和配置文件的加载，并设置为全局可用
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    UserModule,
    OrderModule,
    PointsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
