import { z } from "zod";

export const starterFormSchema = z.object({
  displayName: z.string().min(1, "Enter a display name").max(80),
});
