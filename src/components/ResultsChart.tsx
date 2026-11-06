import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ChoiceResult } from '../lib/results';

export default function ResultsChart({
  choices,
  total,
  question,
}: {
  choices: ChoiceResult[];
  total: number;
  question: string;
}) {
  if (!choices.length) return null;
  const data = choices.map((c) => ({
    ...c,
    label:
      c.choice_text.length > 30
        ? `${c.choice_text.slice(0, 27)}…`
        : c.choice_text,
  }));
  return (
    <div
      role="img"
      aria-label={`Bar chart for ${question}. Exact counts and percentages are in the table below.`}
      className="mt-5 w-full min-w-0"
    >
      <ResponsiveContainer
        width="100%"
        height={Math.max(180, choices.length * 44 + 50)}
        minWidth={0}
        initialDimension={{ width: 600, height: 240 }}
      >
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 40, bottom: 8, left: 0 }}
          accessibilityLayer
        >
          <CartesianGrid strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            domain={[0, Math.max(1, total)]}
          />
          <YAxis
            type="category"
            dataKey="label"
            width={120}
            tick={{ fontSize: 12 }}
          />
          <Tooltip />
          <Bar
            dataKey="count"
            name="Responses"
            fill="#1d4ed8"
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
