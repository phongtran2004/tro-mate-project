"use client";

import React, { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Headphones,
  Loader2,
  Save,
} from "lucide-react";
import { StepIndicator } from "./components/StepIndicator";
import { Step1LocationCategory } from "./components/Step1LocationCategory";
import { Step2PricingAmenities } from "./components/Step2PricingAmenities";
import { Step3ContentMedia } from "./components/Step3ContentMedia";
import { Step4PackagePayment } from "./components/Step4PackagePayment";
import { PostListingSuccessModal } from "./components/PostListingSuccessModal";
import { AuthGateRequired } from "./components/AuthGateRequired";
import { usePostListingForm } from "./components/usePostListingForm";
import { useAuth } from "@/context/AuthContext";
import { useGetListingByIdForOwnerQuery } from "@/store/api/listingApi";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

function PostListingContent() {
  const [isMounted, setIsMounted] = useState(false);
  const { user, isAuthenticated, isPhoneVerified } = useAuth();
  const searchParams = useSearchParams();
  const editId = searchParams.get("edit") || searchParams.get("editId");

  // Fetch existing listing if in edit mode (owner endpoint — works for any status)
  const { data: existingListing, isLoading: isLoadingListing } =
    useGetListingByIdForOwnerQuery(editId!, { skip: !editId });

  const {
    formData,
    currentStep,
    maxAccessibleStep,
    errors,
    isSubmitting,
    isEditMode,
    successListing,
    userProperties,
    isLoadingProperties,
    updateFormField,
    nextStep,
    prevStep,
    goToStep,
    submitListing,
    resetForm,
    closeSuccessModal,
  } = usePostListingForm({
    editListingId: editId || undefined,
    existingListing: existingListing || null,
    presetRoomId: searchParams.get("room") || undefined,
  });

  // Khi đang ở bước 3 và có ảnh hoặc video đang quét AI / tải lên, chìm nút Tiếp tục đi
  const isMediaUploading =
    currentStep === 3 &&
    (formData.images.some((img) => img.isUploading) || formData.isVideoUploading);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted || (editId && isLoadingListing)) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <Loader2 className="w-6 h-6 text-[#e03c31] animate-spin" />
      </div>
    );
  }

  // 1. Bắt buộc đăng nhập
  if (!isAuthenticated) {
    return <AuthGateRequired type="LOGIN_REQUIRED" />;
  }

  // 2. Bắt buộc xác thực số điện thoại
  const hasVerifiedPhone =
    isPhoneVerified ||
    !!user?.phoneNumber ||
    !!user?.phoneVerified ||
    !!user?.isPhoneVerified ||
    !!user?.hasVerifiedPhone;

  if (!hasVerifiedPhone) {
    return <AuthGateRequired type="PHONE_VERIFICATION_REQUIRED" />;
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] py-6 sm:py-8">
      <div className="max-w-3xl mx-auto px-4 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-slate-900">
              {isEditMode ? "Chỉnh sửa tin cho thuê" : "Đăng tin cho thuê"}
            </h1>
            <p className="text-xs text-slate-500">
              {isEditMode
                ? "Cập nhật thông tin bài đăng hiện tại"
                : "Điền thông tin phòng để xuất bản bài đăng lên hệ thống"}
            </p>
          </div>

          <a
            href="tel:19006868"
            className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#e03c31] bg-white border border-slate-200 px-3 py-1.5 rounded-lg shadow-xs transition-colors whitespace-nowrap"
          >
            <Headphones className="w-3.5 h-3.5 text-[#e03c31]" />
            <span>1900 6868</span>
          </a>
        </div>

        {/* Stepper */}
        <StepIndicator
          currentStep={currentStep}
          onStepClick={goToStep}
          maxAccessibleStep={maxAccessibleStep}
        />

        {/* Body Card */}
        <div>
          {currentStep === 1 && (
            <Step1LocationCategory
              formData={formData}
              onChange={updateFormField}
              errors={errors}
              userProperties={userProperties}
              isLoadingProperties={isLoadingProperties}
              isEditMode={isEditMode}
            />
          )}

          {currentStep === 2 && (
            <Step2PricingAmenities
              formData={formData}
              onChange={updateFormField}
              errors={errors}
            />
          )}

          {currentStep === 3 && (
            <Step3ContentMedia
              formData={formData}
              onChange={updateFormField}
              errors={errors}
            />
          )}

          {currentStep === 4 && (
            <Step4PackagePayment
              formData={formData}
              onChange={updateFormField}
              errors={errors}
              isEditMode={isEditMode}
              currentTier={existingListing?.vipTier}
            />
          )}
        </div>

        {/* Navigation Footer */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 shadow-xs flex items-center justify-between">
          {currentStep > 1 ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={prevStep}
              className="gap-1.5 text-xs font-semibold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quay lại</span>
            </Button>
          ) : (
            <div />
          )}

          <div className="ml-auto">
            {currentStep < 4 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={nextStep}
                disabled={isMediaUploading}
                className={cn(
                  "gap-1.5 text-xs font-semibold px-5 transition-all duration-200",
                  isMediaUploading &&
                    "opacity-50 cursor-not-allowed bg-slate-300 hover:bg-slate-300 text-slate-500 border-slate-300 pointer-events-none shadow-none"
                )}
              >
                {isMediaUploading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
                    <span>{formData.isVideoUploading ? "Đang quét video AI..." : "Đang quét ảnh AI..."}</span>
                  </>
                ) : (
                  <>
                    <span>Tiếp tục</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </Button>
            ) : (
              <Button
                type="button"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                onClick={submitListing}
                className="gap-1.5 text-xs font-semibold px-6 bg-[#e03c31] hover:bg-[#c82b21]"
              >
                {isEditMode ? (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {formData.isRenewing || (existingListing && formData.selectedTier !== existingListing.vipTier)
                        ? "Thanh toán & Lưu thay đổi"
                        : "Lưu thay đổi"}
                    </span>
                  </>
                ) : (
                  <span>Hoàn tất & Đăng tin</span>
                )}
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Success / Status Modal */}
      {successListing && (
        <PostListingSuccessModal
          isOpen={!!successListing}
          onClose={closeSuccessModal}
          listingId={successListing.id}
          title={successListing.title}
          tier={successListing.tier}
          address={successListing.address}
          status={successListing.status}
          rejectionReason={successListing.rejectionReason}
          aiTrustScore={successListing.aiTrustScore}
          vipDeferred={successListing.vipDeferred}
          onReset={resetForm}
          isEditMode={isEditMode}
        />
      )}
    </div>
  );
}

export default function PostListingPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-50 flex items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#e03c31]" />
        </div>
      }
    >
      <PostListingContent />
    </Suspense>
  );
}
