import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { ResponseInterceptor } from '@common/interceptors/response.interceptor';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  // 整体功能： 设置全局数据验证管道，自动对所有传入的请求数据进行验证和转换。

  // 各选项含义：

  // whitelist: true - 白名单模式

  // 自动删除 DTO 类中未定义的属性
  // 例如：如果 DTO 只定义了 name 和 email，但请求发送了额外的 age 属性，该属性会被自动移除
  // transform: true - 类型转换

  // 将请求数据自动转换为 DTO 类中定义的类型
  // 例如：将字符串形式的数字 "123" 转换为数字 123，或将字符串 "true" 转换为布尔值 true
  // forbidNonWhitelisted: true - 禁止非白名单属性

  // 当设置为 true 时，如果请求包含 DTO 中未定义的属性，会直接抛出错误
  // 与 whitelist: true 配合使用，提供更严格的数据验证

  // 整体功能： 设置全局响应拦截器，统一返回格式为 { code: 0, data: any, message: "ok" }
  app.useGlobalInterceptors(new ResponseInterceptor());

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Agent Demo API')
    .setDescription('User management API')
    .setVersion('1.0')
    .build();
  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, swaggerDocument);

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
