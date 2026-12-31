/**
 * Vue d'une parcelle sur les cartes de l'accueil : la vraie image satellite autour de la
 * parcelle, avec son contour. Sans contour ni position (ou sur l'application native), une
 * photo de culture la remplace. Les badges passés en enfants se posent par-dessus.
 */
import type { ReactNode } from "react";
import { ImageBackground, type ImageSourcePropType, Platform, StyleSheet, View } from "react-native";

import { ParcelMap } from "@/components/parcel-map";
import type { CachedParcel } from "@/lib/parcel-cache";

const OUTLINE = "#FFD54F";

export function ParcelView({
  parcel,
  fallback,
  height,
  radius,
  children,
}: {
  parcel: CachedParcel | undefined;
  fallback: ImageSourcePropType;
  height: number;
  radius: number;
  children?: ReactNode;
}) {
  const mappable = Platform.OS === "web" && parcel && (parcel.geometry || parcel.centroid);
  if (!mappable) {
    return (
      <ImageBackground source={fallback} style={{ height, borderRadius: radius, overflow: "hidden" }} imageStyle={{ borderRadius: radius }} resizeMode="cover">
        {children}
      </ImageBackground>
    );
  }
  return (
    <View style={{ height, borderRadius: radius, overflow: "hidden", backgroundColor: "#3B4A3C" }} accessibilityLabel={`Vue satellite de ${parcel.local_name || "la parcelle"}`}>
      {/* La carte ne reçoit pas les touchers : toute la carte de visite reste un seul bouton. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <ParcelMap parcels={[parcel]} base="satellite" height={height} still tints={{ [parcel.id]: OUTLINE }} creditOffset={0} fitKey={parcel.id} />
      </View>
      {children}
    </View>
  );
}
