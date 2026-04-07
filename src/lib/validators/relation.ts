import { z } from "zod";

export const createRelationSchema = z
  .object({
    fromMemberId: z.string().trim().min(1, "请选择关系起点成员"),
    toMemberId: z.string().trim().min(1, "请选择关系终点成员"),
    relationType: z.enum(["FATHER_OF", "MOTHER_OF", "SPOUSE_OF"]),
  })
  .refine((value) => value.fromMemberId !== value.toMemberId, {
    message: "不能将成员与自己建立关系",
    path: ["toMemberId"],
  });

export type CreateRelationInput = z.infer<typeof createRelationSchema>;
