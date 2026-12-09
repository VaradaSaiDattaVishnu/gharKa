"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  LogOut,
  ShoppingBag,
  ChefHat,
  Shield,
  Info,
  Camera,
  MapPin,
  Pencil,
  Check,
  X,
} from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { LoadingPot } from "@/components/shared/loading-pot";
import { LocationPrompt } from "@/components/shared/location-prompt";
import { useAuthStore } from "@/store/auth-store";
import { useLocationStore } from "@/store/location-store";
import { useUIStore } from "@/store/ui-store";
import { useMe, useLogout, useUpdateProfile, useSwitchRole } from "@/hooks/use-auth";
import { uploadImage } from "@/lib/upload";

export default function ProfilePage() {
  const { user, setUser } = useAuthStore();
  const me = useMe();
  const logout = useLogout();
  const updateProfile = useUpdateProfile();
  const switchRole = useSwitchRole();
  const { addToast } = useUIStore();
  const { address, latitude, clearLocation } = useLocationStore();
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [changingLocation, setChangingLocation] = useState(false);

  // Pull the freshest user from the server into the store (role/suspension
  // changes made elsewhere show up here).
  useEffect(() => {
    if (me.data?.data) {
      setUser(me.data.data);
    }
  }, [me.data, setUser]);

  const currentUser = me.data?.data ?? user;

  if (!currentUser) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 px-4 text-center">
        {me.isLoading ? (
          <LoadingPot size="lg" />
        ) : (
          <>
            <p className="font-body text-slate">
              We couldn&apos;t load your profile. Please log in again.
            </p>
            <Button variant="primary" onClick={logout}>
              Go to login
            </Button>
          </>
        )}
      </div>
    );
  }

  const isAdmin = currentUser.role === "ADMIN";
  const isSeller = currentUser.role === "SELLER";

  const saveName = async () => {
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      addToast("Name must be at least 2 characters", "warning");
      return;
    }
    try {
      await updateProfile.mutateAsync({ name: trimmed });
      setEditingName(false);
      addToast("Name updated", "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Couldn't update name", "error");
    }
  };

  const changeAvatar = async (file: File | undefined) => {
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadImage(file, "avatars");
      await updateProfile.mutateAsync({ avatarUrl: url });
      addToast("Photo updated", "success");
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Couldn't update photo", "error");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const toggleCookMode = async () => {
    const next = isSeller ? "BUYER" : "SELLER";
    try {
      await switchRole.mutateAsync(next);
      addToast(
        next === "SELLER"
          ? "Cook mode on — add dishes from My Kitchen"
          : "Cook mode off — your dishes stay saved",
        "success"
      );
    } catch (err) {
      addToast(err instanceof Error ? err.message : "Couldn't switch mode", "error");
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 sm:px-6 py-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-6"
      >
        {/* Profile Card */}
        <Card className="overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-turmeric to-terracotta" />
          <CardContent className="-mt-10 flex flex-col items-center text-center pb-6">
            <div className="relative">
              <Avatar
                src={currentUser.avatarUrl}
                name={currentUser.name}
                size="xl"
                blob
                className="border-4 border-white shadow-md"
              />
              <label
                className="absolute -bottom-1 -right-1 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-turmeric text-white shadow-md hover:bg-turmeric-dark transition-colors"
                aria-label="Change profile photo"
              >
                {uploadingAvatar ? <LoadingDot /> : <Camera className="h-4 w-4" />}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  disabled={uploadingAvatar}
                  onChange={(e) => {
                    changeAvatar(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>

            {editingName ? (
              <div className="mt-3 flex w-full max-w-xs items-start gap-2">
                <Input
                  aria-label="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && saveName()}
                  maxLength={100}
                  autoFocus
                />
                <Button size="icon" variant="secondary" onClick={saveName} isLoading={updateProfile.isPending} aria-label="Save name">
                  {!updateProfile.isPending && <Check className="h-4 w-4" />}
                </Button>
                <Button size="icon" variant="ghost" onClick={() => setEditingName(false)} aria-label="Cancel">
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <button
                className="group mt-3 flex items-center gap-2"
                onClick={() => {
                  setName(currentUser.name ?? "");
                  setEditingName(true);
                }}
              >
                <h2 className="font-heading text-xl font-bold text-charcoal">
                  {currentUser.name || "GharKa User"}
                </h2>
                <Pencil className="h-4 w-4 text-ash group-hover:text-charcoal" aria-label="Edit name" />
              </button>
            )}
            <p className="text-sm font-body text-slate">{currentUser.phone}</p>
            <div className="flex items-center gap-2 mt-2">
              <Badge variant={isSeller ? "coriander" : isAdmin ? "terracotta" : "turmeric"}>
                {isSeller && <ChefHat className="h-3 w-3 mr-1" />}
                {currentUser.role === "BUYER" && <ShoppingBag className="h-3 w-3 mr-1" />}
                {isAdmin && <Shield className="h-3 w-3 mr-1" />}
                {isSeller ? "Home cook" : isAdmin ? "Admin" : "Food lover"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {/* Settings */}
        <div className="space-y-1.5">
          <h3 className="px-1 text-xs font-body font-semibold uppercase tracking-wide text-ash">Settings</h3>

          {!isAdmin && (
            <div className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-white border border-mist/30">
              <ChefHat className="h-5 w-5 text-slate" />
              <div className="flex-1">
                <p className="font-body text-sm font-medium text-charcoal">Cook mode</p>
                <p className="text-xs font-body text-slate">
                  {isSeller ? "You can list dishes for neighbours" : "Turn on to sell your home cooking"}
                </p>
              </div>
              <button
                role="switch"
                aria-checked={isSeller}
                aria-label="Cook mode"
                onClick={toggleCookMode}
                disabled={switchRole.isPending}
                className={`relative h-6 w-11 rounded-full transition-colors disabled:opacity-50 ${isSeller ? "bg-coriander" : "bg-mist"}`}
              >
                <span
                  className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${isSeller ? "left-[22px]" : "left-0.5"}`}
                />
              </button>
            </div>
          )}

          <div className="px-4 py-3.5 rounded-xl bg-white border border-mist/30">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-slate" />
              <div className="flex-1 min-w-0">
                <p className="font-body text-sm font-medium text-charcoal">Location</p>
                <p className="text-xs font-body text-slate truncate">
                  {latitude !== null ? address?.split(",").slice(0, 3).join(",") || "Current location" : "Not set"}
                </p>
              </div>
              <button
                onClick={() => {
                  clearLocation();
                  setChangingLocation(true);
                }}
                className="text-sm font-body font-semibold text-turmeric hover:underline"
              >
                Change
              </button>
            </div>
            {changingLocation && latitude === null && (
              <div className="mt-4 -mx-4">
                <LocationPrompt />
              </div>
            )}
          </div>

          {isAdmin && <MenuItem icon={Shield} label="Admin Dashboard" href="/admin" />}
          <MenuItem icon={Info} label="About GharKa" href="/" />
        </div>

        {/* Disclaimer */}
        <div className="rounded-xl bg-cloud/80 p-4 text-center">
          <p className="text-xs font-body text-slate leading-relaxed">
            GharKa connects neighbors who cook with those who want to eat.
            We don&apos;t process payments, guarantee food quality, or handle
            disputes. All transactions happen directly between users.
          </p>
        </div>

        {/* Logout */}
        <Button
          variant="ghost"
          size="lg"
          className="w-full text-error hover:bg-red-50"
          onClick={logout}
        >
          <LogOut className="h-5 w-5 mr-2" />
          Log out
        </Button>
      </motion.div>
    </div>
  );
}

function LoadingDot() {
  return <span className="h-3 w-3 rounded-full border-2 border-white border-t-transparent animate-spin" />;
}

function MenuItem({
  icon: Icon,
  label,
  href,
}: {
  icon: typeof Info;
  label: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="flex items-center gap-3 px-4 py-3.5 rounded-xl bg-white border border-mist/30 hover:bg-cloud/50 transition-colors"
    >
      <Icon className="h-5 w-5 text-slate" />
      <span className="font-body text-sm font-medium text-charcoal">
        {label}
      </span>
    </Link>
  );
}
