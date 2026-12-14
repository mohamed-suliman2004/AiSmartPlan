import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export interface ScorePoint {
    id: number;
    quiz_title: string;
    score: number;
    total: number;
    percentage: number;
    date: string | null;
}

interface ScoreChartProps {
    data: ScorePoint[];
}

export function ScoreChart({ data }: ScoreChartProps) {
    if (data.length === 0) {
        return (
            <div className="text-muted-foreground flex h-64 items-center justify-center rounded-lg border border-dashed text-sm">
                حل امتحاناً واحداً على الأقل لعرض منحنى تطور درجاتك هنا.
            </div>
        );
    }

    return (
        <div className="h-64 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                    <Tooltip
                        formatter={(value: number) => [`${value}%`, 'النسبة']}
                        labelFormatter={(_, payload) => {
                            const point = payload?.[0]?.payload as ScorePoint | undefined;
                            return point ? `${point.quiz_title} (${point.score}/${point.total})` : '';
                        }}
                    />
                    <Area
                        type="monotone"
                        dataKey="percentage"
                        stroke="#6366f1"
                        fill="#6366f1"
                        fillOpacity={0.2}
                        strokeWidth={2}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}
