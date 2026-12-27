import type { Difficulty } from '../types';

export function DifficultyBadge({ difficulty }: { difficulty: Difficulty }) {
  const styles =
    difficulty === 'Easy'
      ? 'text-[color:var(--diff-easy)] bg-[#00b8a3]/10 border-[#00b8a3]/20'
      : difficulty === 'Medium'
        ? 'text-[color:var(--diff-medium)] bg-[#ffc01e]/10 border-[#ffc01e]/25'
        : 'text-[color:var(--diff-hard)] bg-[#ff375f]/10 border-[#ff375f]/25';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${styles}`}
    >
      {difficulty}
    </span>
  );
}
