import { z } from "zod";

const YEAR_MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

function emptyToNull(value: string | null | undefined) {
  if (value == null) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

const optionalYearMonthSchema = z
  .string()
  .trim()
  .transform((value) => emptyToNull(value))
  .nullable()
  .refine((value) => value === null || YEAR_MONTH_REGEX.test(value), {
    message: "出生年月格式应为 YYYY-MM",
  });

const optionalAddressSchema = z
  .string()
  .trim()
  .transform((value) => emptyToNull(value))
  .nullable();

const optionalGenerationSchema = z
  .union([z.number().int().min(1).max(99), z.string().trim(), z.null()])
  .transform((value) => {
    if (value === null) {
      return null;
    }

    if (typeof value === "number") {
      return value;
    }

    if (value.length === 0) {
      return null;
    }

    const parsed = Number(value);
    return Number.isNaN(parsed) ? Number.NaN : parsed;
  })
  .refine((value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 99), {
    message: "父系代际应为 1-99 的整数",
  });

export const createMemberSchema = z.object({
  fullName: z.string().trim().min(1, "姓名不能为空").max(40, "姓名长度不能超过 40 个字符"),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"]).default("UNKNOWN"),
  birthYearMonth: optionalYearMonthSchema.default(null),
  address: optionalAddressSchema.default(null),
  aliveStatus: z.enum(["ALIVE", "DECEASED", "UNKNOWN"]).default("UNKNOWN"),
  paternalGeneration: optionalGenerationSchema.default(null),
});

export const updateMemberSchema = createMemberSchema.partial().refine(
  (value) =>
    value.fullName !== undefined ||
    value.gender !== undefined ||
    value.birthYearMonth !== undefined ||
    value.address !== undefined ||
    value.aliveStatus !== undefined ||
    value.paternalGeneration !== undefined,
  {
    message: "至少提供一个可更新字段",
  }
);

export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
