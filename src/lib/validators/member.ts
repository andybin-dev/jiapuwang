import { z } from "zod";

const DATE_REGEX = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/;

function emptyToNull(value: string | null | undefined) {
  if (value == null) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length === 0 ? null : trimmed;
}

function validateDateParts(year: string, monthRaw: string, dayRaw?: string) {
  const monthNumber = Number(monthRaw);
  if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) {
    return false;
  }

  if (dayRaw !== undefined) {
    const dayNumber = Number(dayRaw);
    if (!Number.isInteger(dayNumber) || dayNumber < 1) {
      return false;
    }

    // Compute days in month (year is always valid here since it's already matched by regex)
    const yearNumber = Number(year);
    const daysInMonth = new Date(yearNumber, monthNumber, 0).getDate();
    if (dayNumber > daysInMonth) {
      return false;
    }
  }

  return true;
}

function formatDateParts(year: string, monthRaw: string, dayRaw?: string) {
  const month = String(Number(monthRaw)).padStart(2, "0");
  if (dayRaw !== undefined) {
    const day = String(Number(dayRaw)).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  return `${year}-${month}`;
}

const optionalDateSchema = z
  .string()
  .trim()
  .transform((value) => {
    const normalized = emptyToNull(value);

    if (normalized === null) {
      return null;
    }

    const match = normalized.match(DATE_REGEX);
    if (!match) {
      return normalized;
    }

    const [, year, monthRaw, dayRaw] = match;
    if (!validateDateParts(year, monthRaw, dayRaw)) {
      return normalized;
    }

    return formatDateParts(year, monthRaw, dayRaw);
  })
  .nullable()
  .refine((value) => {
    if (value === null) {
      return true;
    }

    const match = value.match(DATE_REGEX);
    if (!match) {
      return false;
    }

    const [, year, monthRaw, dayRaw] = match;
    return validateDateParts(year, monthRaw, dayRaw);
  }, {
    message: "日期格式应为 YYYY-MM 或 YYYY-MM-DD",
  });

const optionalAddressSchema = z
  .string()
  .trim()
  .transform((value) => emptyToNull(value))
  .nullable();

const optionalRemarkSchema = z
  .string()
  .trim()
  .max(500, "备注长度不能超过 500 个字符")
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

    if (Number.isNaN(parsed)) {
      return Number.NaN;
    }

    if (parsed <= 0) {
      // Backward compatibility for historical data where 0 represented unknown generation.
      return null;
    }

    return parsed;
  })
  .refine((value) => value === null || (Number.isInteger(value) && value >= 0 && value <= 99), {
    message: "父系代际应为 0-99 的整数",
  });

const optionalBirthOrderSchema = z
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

    if (Number.isNaN(parsed)) {
      return Number.NaN;
    }

    if (parsed <= 0) {
      return null;
    }

    return parsed;
  })
  .refine((value) => value === null || (Number.isInteger(value) && value >= 1 && value <= 99), {
    message: "排行应为 1-99 的整数",
  });

const memberBaseSchema = z.object({
  fullName: z.string().trim().min(1, "姓名不能为空").max(40, "姓名长度不能超过 40 个字符"),
  gender: z.enum(["MALE", "FEMALE", "UNKNOWN"]).default("UNKNOWN"),
  birthYearMonth: optionalDateSchema.default(null),
  birthCalendar: z.enum(["SOLAR", "LUNAR"]).default("SOLAR"),
  deathYearMonth: optionalDateSchema.default(null),
  deathCalendar: z.enum(["SOLAR", "LUNAR"]).nullable().default(null),
  remark: optionalRemarkSchema.default(null),
  address: optionalAddressSchema.default(null),
  aliveStatus: z.enum(["ALIVE", "DECEASED", "UNKNOWN"]).default("UNKNOWN"),
  paternalGeneration: optionalGenerationSchema.default(null),
  birthOrder: optionalBirthOrderSchema.default(null),
});

export const createMemberSchema = memberBaseSchema.superRefine((value, context) => {
  if (value.deathYearMonth !== null && value.deathCalendar === null) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["deathCalendar"],
      message: "填写去世时间时请选择公历或农历",
    });
  }

  if (value.deathYearMonth === null && value.deathCalendar !== null) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["deathYearMonth"],
      message: "已选择去世历法，请填写去世时间",
    });
  }
});

export const updateMemberSchema = memberBaseSchema
  .partial()
  .refine(
    (value) =>
      value.fullName !== undefined ||
      value.gender !== undefined ||
      value.birthYearMonth !== undefined ||
      value.birthCalendar !== undefined ||
      value.deathYearMonth !== undefined ||
      value.deathCalendar !== undefined ||
      value.remark !== undefined ||
      value.address !== undefined ||
      value.aliveStatus !== undefined ||
      value.paternalGeneration !== undefined ||
      value.birthOrder !== undefined,
    {
      message: "至少提供一个可更新字段",
    }
  )
  .superRefine((value, context) => {
    const hasDeathYearMonth = value.deathYearMonth !== undefined;
    const hasDeathCalendar = value.deathCalendar !== undefined;

    if (!hasDeathYearMonth && !hasDeathCalendar) {
      return;
    }

    if (value.deathYearMonth !== null && value.deathCalendar === null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deathCalendar"],
        message: "填写去世时间时请选择公历或农历",
      });
    }

    if (value.deathYearMonth === null && value.deathCalendar !== null) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["deathYearMonth"],
        message: "已选择去世历法，请填写去世时间",
      });
    }
  });

export type CreateMemberInput = z.infer<typeof createMemberSchema>;
export type UpdateMemberInput = z.infer<typeof updateMemberSchema>;
