import { Button } from "@/components/ui/button";
import FormCreateRentalContract from "@/lib/components/landlord/rental_contracts/FormCreateRentalContract";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function CreateContractPage() {
  return (
    <div className="flex flex-col gap-y-4 p-3 sm:p-4 md:p-5">
      <div className="flex items-start gap-3">
        <Link href="/landlord/rental_contracts">
            <Button
            variant="outline"
            size="icon"
            className="mt-1 shrink-0 bg-white"
            aria-label="Quay lại danh sách hợp đồng"
            >
            <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>

          <span className="text-2xl font-bold tracking-tight text-slate-900 md:text-3xl">Tạo hợp đồng</span>
        </div>
      <FormCreateRentalContract />
    </div>
  );
}
