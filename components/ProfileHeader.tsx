"use client";

import Image from "next/image";
import { useState } from "react";

interface ProfileHeaderProps {
  name: string;
  email: string;
  profileImageUrl?: string;
  fallbackInitials?: string;
}

export default function ProfileHeader({
  name, email, profileImageUrl, fallbackInitials,
}: ProfileHeaderProps) {
  const [failedUrl, setFailedUrl] = useState("");
  const initials = fallbackInitials || name.trim().split(/\s+/).slice(0, 2)
    .map(word => Array.from(word)[0]?.toUpperCase()).join("") || "?";
  const localImage = profileImageUrl?.startsWith("/") && !profileImageUrl.startsWith("//");

  return (
    <div className="flex min-w-0 items-center gap-3 px-2">
      <div aria-hidden="true" className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-indigo-100 text-sm font-bold text-indigo-950">
        {profileImageUrl && profileImageUrl !== failedUrl ? (
          <Image width={44} height={44} alt="" src={profileImageUrl}
            unoptimized={!localImage} onError={() => setFailedUrl(profileImageUrl)}
            className="size-full object-cover" />
        ) : initials}
      </div>
      <div className="min-w-0">
        <p title={name} className="truncate text-sm font-semibold">{name}</p>
        <p title={email} className="truncate text-xs opacity-85">{email}</p>
      </div>
    </div>
  );
}
