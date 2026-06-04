import { ApiProperty } from '@nestjs/swagger';

export class ResponseDto<TData = unknown> {
  @ApiProperty({ example: 0 })
  code: number;

  @ApiProperty()
  data: TData;

  @ApiProperty({ example: 'ok' })
  message: string;
}
