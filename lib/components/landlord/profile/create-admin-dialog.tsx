// "use client";

// import { AlertCircle, Loader2, Plus } from "lucide-react";
// import { useState, type FormEvent } from "react";

// import { Button } from "@/components/ui/button";
// import {
//   Dialog,
//   DialogContent,
//   DialogDescription,
//   DialogFooter,
//   DialogHeader,
//   DialogTitle,
// } from "@/components/ui/dialog";
// import { Input } from "@/components/ui/input";

// type CreateAdminDialogProps = {
//   open: boolean;
//   onOpenChange: (open: boolean) => void;
//   onSuccess: () => void;
// };

// type AdminFormData = {
//   email: string;
//   full_name: string;
//   phone: string;
//   identity_number: string;
//   date_of_birth: string;
//   province_code: string;
//   ward_code: string;
//   address_detail: string;
// };

// const INITIAL_FORM: AdminFormData = {
//   email: "",
//   full_name: "",
//   phone: "",
//   identity_number: "",
//   date_of_birth: "",
//   province_code: "",
//   ward_code: "",
//   address_detail: "",
// };

// export default function CreateAdminDialog({
//   open,
//   onOpenChange,
//   onSuccess,
// }: CreateAdminDialogProps) {
//   const [form, setForm] = useState<AdminFormData>(INITIAL_FORM);
//   const [submitting, setSubmitting] = useState(false);
//   const [error, setError] = useState<string | null>(null);

//   const handleChange = (field: keyof AdminFormData, value: string) => {
//     setForm((prev) => ({
//       ...prev,
//       [field]: value,
//     }));
//   };

//   const handleOpenChange = (value: boolean) => {
//     if (submitting) return;

//     onOpenChange(value);

//     if (!value) {
//       setError(null);
//     }
//   };

//   const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
//     event.preventDefault();

//     try {
//       setSubmitting(true);
//       setError(null);

//       const response = await fetch("/api/landlord/profiles/admin", {
//         method: "POST",
//         headers: {
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({
//           user: {
//             email: form.email.trim(),
//           },
//           profile: {
//             full_name: form.full_name.trim(),
//             phone: form.phone.trim(),
//             identity_number: form.identity_number.trim() || null,
//             date_of_birth: form.date_of_birth || null,
//             province_code: form.province_code.trim() || null,
//             ward_code: form.ward_code.trim() || null,
//             address_detail: form.address_detail.trim() || null,
//           },
//         }),
//       });

//       const result = await response.json();

//       if (!response.ok || !result.success) {
//         throw new Error(result.message || "Không thể tạo tài khoản quản trị.");
//       }

//       setForm(INITIAL_FORM);
//       onOpenChange(false);
//       onSuccess();
//     } catch (err) {
//       setError(
//         err instanceof Error
//           ? err.message
//           : "Đã xảy ra lỗi khi tạo tài khoản quản trị.",
//       );
//     } finally {
//       setSubmitting(false);
//     }
//   };

//   return (
//     <Dialog open={open} onOpenChange={handleOpenChange}>
//       <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
//         <DialogHeader>
//           <DialogTitle>Thêm tài khoản quản trị</DialogTitle>
//           <DialogDescription>
//             Nhập thông tin tài khoản và hồ sơ của quản trị viên mới. Tài khoản
//             sẽ được tạo ở trạng thái chưa kích hoạt.
//           </DialogDescription>
//         </DialogHeader>

//         <form onSubmit={handleSubmit} className="space-y-5">
//           {/* Thông tin tài khoản */}
//           <div className="space-y-3">
//             <h3 className="text-sm font-semibold text-gray-900">
//               Thông tin tài khoản
//             </h3>

//             <div className="space-y-2">
//               <label htmlFor="admin-email" className="text-sm font-medium">
//                 Email <span className="text-red-500">*</span>
//               </label>

//               <Input
//                 id="admin-email"
//                 type="email"
//                 required
//                 maxLength={255}
//                 placeholder="example@gmail.com"
//                 value={form.email}
//                 onChange={(e) => handleChange("email", e.target.value)}
//               />
//             </div>
//           </div>

//           {/* Thông tin cá nhân */}
//           <div className="space-y-3">
//             <h3 className="text-sm font-semibold text-gray-900">
//               Thông tin cá nhân
//             </h3>

//             <div className="grid gap-4 sm:grid-cols-2">
//               <div className="space-y-2 sm:col-span-2">
//                 <label
//                   htmlFor="admin-full-name"
//                   className="text-sm font-medium"
//                 >
//                   Họ và tên <span className="text-red-500">*</span>
//                 </label>

//                 <Input
//                   id="admin-full-name"
//                   required
//                   maxLength={255}
//                   placeholder="Nhập họ và tên"
//                   value={form.full_name}
//                   onChange={(e) => handleChange("full_name", e.target.value)}
//                 />
//               </div>

//               <div className="space-y-2">
//                 <label htmlFor="admin-phone" className="text-sm font-medium">
//                   Số điện thoại <span className="text-red-500">*</span>
//                 </label>

//                 <Input
//                   id="admin-phone"
//                   required
//                   maxLength={20}
//                   placeholder="Nhập số điện thoại"
//                   value={form.phone}
//                   onChange={(e) => handleChange("phone", e.target.value)}
//                 />
//               </div>

//               <div className="space-y-2">
//                 <label htmlFor="admin-identity" className="text-sm font-medium">
//                   Số CCCD
//                 </label>

//                 <Input
//                   id="admin-identity"
//                   maxLength={50}
//                   placeholder="Nhập số CCCD"
//                   value={form.identity_number}
//                   onChange={(e) =>
//                     handleChange("identity_number", e.target.value)
//                   }
//                 />
//               </div>

//               <div className="space-y-2">
//                 <label htmlFor="admin-dob" className="text-sm font-medium">
//                   Ngày sinh
//                 </label>

//                 <Input
//                   id="admin-dob"
//                   type="date"
//                   value={form.date_of_birth}
//                   onChange={(e) =>
//                     handleChange("date_of_birth", e.target.value)
//                   }
//                 />
//               </div>

//               <div className="space-y-2">
//                 <label htmlFor="admin-province" className="text-sm font-medium">
//                   Mã tỉnh/thành phố
//                 </label>

//                 <Input
//                   id="admin-province"
//                   placeholder="Nhập mã tỉnh/thành phố"
//                   value={form.province_code}
//                   onChange={(e) =>
//                     handleChange("province_code", e.target.value)
//                   }
//                 />
//               </div>

//               <div className="space-y-2">
//                 <label htmlFor="admin-ward" className="text-sm font-medium">
//                   Mã phường/xã
//                 </label>

//                 <Input
//                   id="admin-ward"
//                   placeholder="Nhập mã phường/xã"
//                   value={form.ward_code}
//                   onChange={(e) => handleChange("ward_code", e.target.value)}
//                 />
//               </div>

//               <div className="space-y-2 sm:col-span-2">
//                 <label htmlFor="admin-address" className="text-sm font-medium">
//                   Địa chỉ chi tiết
//                 </label>

//                 <Input
//                   id="admin-address"
//                   placeholder="Số nhà, tên đường..."
//                   value={form.address_detail}
//                   onChange={(e) =>
//                     handleChange("address_detail", e.target.value)
//                   }
//                 />
//               </div>
//             </div>
//           </div>

//           {/* Lỗi */}
//           {error && (
//             <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
//               <AlertCircle className="mt-0.5 size-4 shrink-0" />
//               <span>{error}</span>
//             </div>
//           )}

//           <DialogFooter>
//             <Button
//               type="button"
//               variant="outline"
//               disabled={submitting}
//               onClick={() => handleOpenChange(false)}
//             >
//               Hủy
//             </Button>

//             <Button type="submit" disabled={submitting}>
//               {submitting ? (
//                 <>
//                   <Loader2 className="mr-2 size-4 animate-spin" />
//                   Đang tạo...
//                 </>
//               ) : (
//                 <>
//                   <Plus className="mr-2 size-4" />
//                   Tạo tài khoản
//                 </>
//               )}
//             </Button>
//           </DialogFooter>
//         </form>
//       </DialogContent>
//     </Dialog>
//   );
// }

"use client";

import {
  AlertCircle,
  Check,
  ChevronsUpDown,
  Loader2,
  Plus,
} from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

import {
  getProvinces,
  getWards,
  type Province,
  type Ward,
} from "@/lib/utils/administrative-units";

// ============================================================
// TYPES
// ============================================================

type CreateAdminDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
};

type AdminFormData = {
  email: string;
  full_name: string;
  phone: string;
  identity_number: string;
  date_of_birth: string;
  province_code: string;
  ward_code: string;
  address_detail: string;
};

type LocationOption = {
  code: string;
  name: string;
};

const INITIAL_FORM: AdminFormData = {
  email: "",
  full_name: "",
  phone: "",
  identity_number: "",
  date_of_birth: "",
  province_code: "",
  ward_code: "",
  address_detail: "",
};

// ============================================================
// LOCATION COMBOBOX
// ============================================================

type LocationComboboxProps = {
  value: string;
  options: LocationOption[];
  placeholder: string;
  searchPlaceholder: string;
  disabled?: boolean;
  loading?: boolean;
  onSelect: (code: string) => void;
};

function LocationCombobox({
  value,
  options,
  placeholder,
  searchPlaceholder,
  disabled = false,
  loading = false,
  onSelect,
}: LocationComboboxProps) {
  const [open, setOpen] = useState(false);

  const selectedOption = options.find((option) => option.code === value);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="w-full justify-between font-normal"
          >
            <span className="truncate">
              {loading
                ? "Đang tải dữ liệu..."
                : selectedOption?.name || placeholder}
            </span>

            {loading ? (
              <Loader2 className="ml-2 h-4 w-4 animate-spin" />
            ) : (
              <ChevronsUpDown className="ml-2 h-4 w-4 opacity-50" />
            )}
          </Button>
        }
      />

      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] p-0"
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />

          <CommandList>
            <CommandEmpty>Không tìm thấy dữ liệu.</CommandEmpty>

            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.code}
                  value={`${option.name} ${option.code}`}
                  onSelect={() => {
                    onSelect(option.code);
                    setOpen(false);
                  }}
                >
                  <Check
                    className={`mr-2 h-4 w-4 ${
                      value === option.code ? "opacity-100" : "opacity-0"
                    }`}
                  />
                  {option.name}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export default function CreateAdminDialog({
  open,
  onOpenChange,
  onSuccess,
}: CreateAdminDialogProps) {
  const [form, setForm] = useState<AdminFormData>(INITIAL_FORM);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Administrative units
  const [provinces, setProvinces] = useState<Province[]>([]);
  const [provincesLoading, setProvincesLoading] = useState(true);
  const [provincesError, setProvincesError] = useState<string | null>(null);

  const [wards, setWards] = useState<Ward[]>([]);
  const [wardsLoading, setWardsLoading] = useState(false);
  const [wardsError, setWardsError] = useState<string | null>(null);

  // ----------------------------------------------------------
  // LOAD PROVINCES
  // ----------------------------------------------------------

  useEffect(() => {
    let cancelled = false;

    const loadProvinces = async () => {
      try {
        setProvincesLoading(true);
        setProvincesError(null);

        const result = await getProvinces();

        if (!cancelled) {
          setProvinces(result);
        }
      } catch (err) {
        console.error("Lỗi lấy danh sách tỉnh/thành phố:", err);

        if (!cancelled) {
          setProvinces([]);
          setProvincesError("Không thể tải danh sách tỉnh/thành phố.");
        }
      } finally {
        if (!cancelled) {
          setProvincesLoading(false);
        }
      }
    };

    void loadProvinces();

    return () => {
      cancelled = true;
    };
  }, []);

  // ----------------------------------------------------------
  // LOAD WARDS WHEN PROVINCE CHANGES
  // ----------------------------------------------------------

  useEffect(() => {
    if (!form.province_code) {
      setWards([]);
      setWardsError(null);
      setWardsLoading(false);
      return;
    }

    let cancelled = false;

    const loadWards = async () => {
      try {
        setWardsLoading(true);
        setWardsError(null);

        const result = await getWards(Number(form.province_code));

        if (!cancelled) {
          setWards(result);
        }
      } catch (err) {
        console.error("Lỗi lấy danh sách phường/xã:", err);

        if (!cancelled) {
          setWards([]);
          setWardsError("Không thể tải danh sách phường/xã.");
        }
      } finally {
        if (!cancelled) {
          setWardsLoading(false);
        }
      }
    };

    void loadWards();

    return () => {
      cancelled = true;
    };
  }, [form.province_code]);

  // ----------------------------------------------------------
  // FORM HANDLERS
  // ----------------------------------------------------------

  const handleChange = (field: keyof AdminFormData, value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleProvinceChange = (code: string) => {
    setForm((prev) => ({
      ...prev,
      province_code: code,
      ward_code: "",
    }));
  };

  const handleOpenChange = (value: boolean) => {
    if (submitting) return;

    onOpenChange(value);

    if (!value) {
      setError(null);
    }
  };

  // ----------------------------------------------------------
  // SUBMIT
  // ----------------------------------------------------------

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setSubmitting(true);
      setError(null);

      const response = await fetch("/api/landlord/profiles/admin", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          user: {
            email: form.email.trim(),
          },
          profile: {
            full_name: form.full_name.trim(),
            phone: form.phone.trim(),
            identity_number: form.identity_number.trim() || null,
            date_of_birth: form.date_of_birth || null,
            province_code: form.province_code || null,
            ward_code: form.ward_code || null,
            address_detail: form.address_detail.trim() || null,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Không thể tạo tài khoản quản trị.");
      }

      setForm(INITIAL_FORM);
      setError(null);
      onOpenChange(false);
      onSuccess();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi tạo tài khoản quản trị.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ----------------------------------------------------------
  // LOCATION OPTIONS
  // ----------------------------------------------------------

  const provinceOptions: LocationOption[] = provinces.map((province) => ({
    code: String(province.code),
    name: province.name,
  }));

  const wardOptions: LocationOption[] = wards.map((ward) => ({
    code: String(ward.code),
    name: ward.name,
  }));

  // ----------------------------------------------------------
  // RENDER
  // ----------------------------------------------------------

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Thêm tài khoản quản trị</DialogTitle>

          <DialogDescription>
            Nhập thông tin tài khoản và hồ sơ của quản trị viên mới. Tài khoản
            sẽ được tạo ở trạng thái chưa kích hoạt.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* ACCOUNT INFORMATION */}

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Thông tin tài khoản</h3>

            <div className="space-y-2">
              <Label htmlFor="admin-email">
                Email <span className="text-red-500">*</span>
              </Label>

              <Input
                id="admin-email"
                type="email"
                required
                maxLength={255}
                placeholder="example@gmail.com"
                value={form.email}
                onChange={(e) => handleChange("email", e.target.value)}
              />
            </div>
          </div>

          {/* PERSONAL INFORMATION */}

          <div className="space-y-3">
            <h3 className="text-sm font-semibold">Thông tin cá nhân</h3>

            <div className="grid gap-4 sm:grid-cols-2">
              {/* FULL NAME */}

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="admin-full-name">
                  Họ và tên <span className="text-red-500">*</span>
                </Label>

                <Input
                  id="admin-full-name"
                  required
                  maxLength={255}
                  placeholder="Nhập họ và tên"
                  value={form.full_name}
                  onChange={(e) => handleChange("full_name", e.target.value)}
                />
              </div>

              {/* PHONE */}

              <div className="space-y-2">
                <Label htmlFor="admin-phone">
                  Số điện thoại <span className="text-red-500">*</span>
                </Label>

                <Input
                  id="admin-phone"
                  required
                  maxLength={20}
                  placeholder="Nhập số điện thoại"
                  value={form.phone}
                  onChange={(e) => handleChange("phone", e.target.value)}
                />
              </div>

              {/* IDENTITY NUMBER */}

              <div className="space-y-2">
                <Label htmlFor="admin-identity">Số CCCD</Label>

                <Input
                  id="admin-identity"
                  maxLength={50}
                  placeholder="Nhập số CCCD"
                  value={form.identity_number}
                  onChange={(e) =>
                    handleChange("identity_number", e.target.value)
                  }
                />
              </div>

              {/* DATE OF BIRTH */}

              <div className="space-y-2">
                <Label htmlFor="admin-dob">Ngày sinh</Label>

                <Input
                  id="admin-dob"
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) =>
                    handleChange("date_of_birth", e.target.value)
                  }
                />
              </div>

              {/* PROVINCE */}

              <div className="space-y-2">
                <Label>Tỉnh / Thành phố</Label>

                <LocationCombobox
                  value={form.province_code}
                  options={provinceOptions}
                  placeholder="Chọn tỉnh / thành phố"
                  searchPlaceholder="Tìm tỉnh / thành phố..."
                  loading={provincesLoading}
                  disabled={provincesLoading}
                  onSelect={handleProvinceChange}
                />

                {provincesError && (
                  <p className="text-xs text-destructive">{provincesError}</p>
                )}
              </div>

              {/* WARD */}

              <div className="space-y-2">
                <Label>Phường / Xã</Label>

                <LocationCombobox
                  value={form.ward_code}
                  options={wardOptions}
                  placeholder={
                    form.province_code ? "Chọn phường / xã" : "Chọn tỉnh trước"
                  }
                  searchPlaceholder="Tìm phường / xã..."
                  disabled={!form.province_code || wardsLoading}
                  loading={wardsLoading}
                  onSelect={(code) => handleChange("ward_code", code)}
                />

                {wardsError && (
                  <p className="text-xs text-destructive">{wardsError}</p>
                )}
              </div>

              {/* ADDRESS DETAIL */}

              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="admin-address">Địa chỉ chi tiết</Label>

                <Input
                  id="admin-address"
                  placeholder="Số nhà, tên đường..."
                  value={form.address_detail}
                  onChange={(e) =>
                    handleChange("address_detail", e.target.value)
                  }
                />
              </div>
            </div>
          </div>

          {/* ERROR */}

          {error && (
            <div className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-600">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* FOOTER */}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => handleOpenChange(false)}
            >
              Hủy
            </Button>

            <Button type="submit" disabled={submitting}>
              {submitting ? (
                <>
                  <Loader2 className="mr-2 size-4 animate-spin" />
                  Đang tạo...
                </>
              ) : (
                <>
                  <Plus className="mr-2 size-4" />
                  Tạo tài khoản
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
