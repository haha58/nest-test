import { getSchemaPath } from '@nestjs/swagger';
import { ResponseDto } from '../dto/response.dto';

export const responseSchema = (dataSchema: Record<string, unknown>) => ({
  allOf: [{ $ref: getSchemaPath(ResponseDto) }],
  properties: {
    data: dataSchema,
  },
});
