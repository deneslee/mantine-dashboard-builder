import { z } from 'zod';

export const chartOptions = z.object({
  form: z
    .enum(['area', 'line', 'bar'])
    .default('area')
    .meta({ title: 'Chart form', description: 'How the series are drawn.' }),
});

export type ChartOptions = z.infer<typeof chartOptions>;
