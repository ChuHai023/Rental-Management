// import { prisma } from "@/lib/prisma";
// import { sendResetPasswordEmail } from "@/lib/types/email";
// import bcrypt from "bcryptjs";
// import { NextResponse } from "next/server";

// export async function POST(req: Request) {
//   try {
//     const body = await req.json();

//     const email = String(body.email ?? "")
//       .trim()
//       .toLowerCase();

//     if (!email) {
//       return NextResponse.json(
//         { error: "Email không hợp lệ!" },
//         { status: 400 },
//       );
//     }

//     const user = await prisma.users.findUnique({
//       where: { email },
//     });

//     // Không nói cho client biết email có tồn tại hay không.

//     if (!user) {
//       return NextResponse.json({
//         success: true,
//         message: "Nếu email tồn tại, mã OTP sẽ được gửi.",
//       });
//     }

//     if (user.status !== "ACTIVE") {
//       return NextResponse.json({
//         success: true,
//         message: "Nếu email tồn tại, mã OTP sẽ được gửi.",
//       });
//     }

//     // Xóa OTP cũ chưa sử dụng
//     await prisma.password_reset_otps.deleteMany({
//       where: {
//         user_id: user.id,
//         used_at: null,
//       },
//     });

//     // Tạo OTP 6 số
//     const otp = Math.floor(100000 + Math.random() * 900000).toString();

//     // Hash OTP trước khi lưu DB
//     const otpHash = await bcrypt.hash(otp, 10);

//     // OTP hết hạn sau 5 phút
//     const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

//     await prisma.password_reset_otps.create({
//       data: {
//         user_id: user.id,
//         otp_hash: otpHash,
//         expires_at: expiresAt,
//       },
//     });

//     // Gửi email
//     await sendResetPasswordEmail(email, otp);

//     return NextResponse.json({
//       success: true,
//       message: "Mã OTP đã được gửi đến email của bạn.",
//     });
//   } catch (error) {
//     console.error("FORGOT PASSWORD ERROR:", error);

//     return NextResponse.json(
//       {
//         error: "Không thể gửi mã OTP. Vui lòng thử lại.",
//       },
//       { status: 500 },
//     );
//   }
// }


import { prisma } from "@/lib/prisma";
import { sendResetPasswordEmail } from "@/lib/types/email";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

type AccountType = "ADMIN" | "TENANT";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const email = String(body.email ?? "")
      .trim()
      .toLowerCase();

    const accountType = String(body.accountType ?? "") as AccountType;

    if (!email || !["ADMIN", "TENANT"].includes(accountType)) {
      return NextResponse.json(
        { error: "Thông tin không hợp lệ!" },
        { status: 400 },
      );
    }

    // Tìm tài khoản theo loại tài khoản
    const account =
      accountType === "ADMIN"
        ? await prisma.admins.findUnique({
            where: { email },
            select: { id: true, status: true },
          })
        : await prisma.users.findUnique({
            where: { email },
            select: { id: true, status: true },
          });

    // Không tiết lộ email có tồn tại hay không
    if (!account || account.status !== "ACTIVE") {
      return NextResponse.json({
        success: true,
        message: "Nếu email tồn tại, mã OTP sẽ được gửi.",
      });
    }

    const adminId = accountType === "ADMIN" ? account.id : null;
    const userId = accountType === "TENANT" ? account.id : null;

    // Xóa OTP cũ chưa sử dụng của tài khoản
    await prisma.password_reset_otps.deleteMany({
      where: {
        ...(accountType === "ADMIN"
          ? { admin_id: adminId }
          : { user_id: userId }),
        used_at: null,
      },
    });

    // Tạo OTP 6 số
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    // Hash OTP trước khi lưu DB
    const otpHash = await bcrypt.hash(otp, 10);

    // OTP hết hạn sau 5 phút
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    await prisma.password_reset_otps.create({
      data: {
        admin_id: adminId,
        user_id: userId,
        otp_hash: otpHash,
        expires_at: expiresAt,
      },
    });

    // Gửi email
    await sendResetPasswordEmail(email, otp);

    return NextResponse.json({
      success: true,
      message: "Mã OTP đã được gửi đến email của bạn.",
    });
  } catch (error) {
    console.error("FORGOT PASSWORD ERROR:", error);

    return NextResponse.json(
      {
        error: "Không thể gửi mã OTP. Vui lòng thử lại.",
      },
      { status: 500 },
    );
  }
}

