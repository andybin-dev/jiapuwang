import { z } from "zod";

export const bindMaterialSchema = z.object({
  memberId: z.string().trim().min(1, "请选择成员"),
  note: z
    .string()
    .trim()
    .max(100, "备注不能超过 100 个字符")
    .optional()
    .transform((value) => {
      if (!value) {
        return null;
      }

      return value.length === 0 ? null : value;
    }),
});

export type BindMaterialInput = z.infer<typeof bindMaterialSchema>;
