export default function TreePage() {
  return (
    <section className="rounded-[32px] border border-[color:var(--border)] bg-[color:var(--surface)] p-6 shadow-[0_18px_70px_rgba(92,47,18,0.05)]">
      <p className="text-xs tracking-[0.24em] text-[color:var(--muted)]">M3 规划</p>
      <h3 className="mt-2 font-[family-name:var(--font-serif)] text-3xl">家谱树视图待实现</h3>
      <p className="mt-4 max-w-3xl text-sm leading-8 text-[color:var(--muted)]">
        这里将接入 React Flow，以父系主线为主展示家谱结构，并在节点详情中呈现母系与配偶信息。
      </p>
    </section>
  );
}
