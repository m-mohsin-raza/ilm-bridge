import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/print-button";
import { ExamCardSheet } from "@/components/report-card";
import { getExamCards } from "@/lib/data";
import { LoadingCards } from "../../../../loading-cards";

type Props = PageProps<"/school/exams/[id]/cards/[classId]">;

async function CardsData({ params }: Props) {
  const { id, classId } = await params;
  const data = await getExamCards(id, classId);
  if (!data) notFound();
  const { cards, ...exam } = data;
  return (
    <main className="mx-auto max-w-[860px] px-[22px] py-6 md:py-8 print:max-w-none print:p-0">
      <div className="print:hidden">
        <Link href={`/school/exams/${id}`} className="text-[15px] font-medium text-[#1957d2] hover:underline">Back to {data.exam.name}</Link>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-[25px] font-bold text-[#131f35]">Result cards of {data.className}</h1>
            <p className="mt-1 text-sm text-[#586478]">{cards.length} {cards.length === 1 ? "card" : "cards"}, each on its own page. Students without any mark are left out. The class teacher can add a remark to each card.</p>
          </div>
          {cards.length > 0 ? <PrintButton /> : null}
        </div>
      </div>
      {cards.map((card) => <ExamCardSheet key={card.id} data={exam} card={card} />)}
    </main>
  );
}

export default function CardsPage(props: Props) {
  return <Suspense fallback={<LoadingCards />}><CardsData {...props} /></Suspense>;
}
