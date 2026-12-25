# Preserve Retrofit / Kotlinx Serialization models
-keepattributes Signature, InnerClasses, EnclosingMethod
-keepattributes RuntimeVisibleAnnotations, RuntimeVisibleParameterAnnotations
-keepclassmembers,allowshrinking,allowobfuscation interface * {
    @retrofit2.http.* <methods>;
}
-dontwarn org.codehaus.mojo.animal_sniffer.IgnoreJRERequirement
-dontwarn javax.annotation.**
-dontwarn kotlin.Unit
-keep,includedescriptorclasses class id.sch.sdn1.absensi.data.model.** { *; }
-if @kotlinx.serialization.Serializable class **
-keepclassmembers class <1> {
    static <1>$Companion Companion;
}
-if @kotlinx.serialization.Serializable class ** {
    static **$Companion Companion;
}
-keepclasseswithmembers class <1>$Companion {
    kotlinx.serialization.KSerializer serializer(...);
}

# Preserve ML Kit ComponentRegistrars instantiated via reflection (R8 strips <init>())
-keep class * implements com.google.firebase.components.ComponentRegistrar {
    public <init>();
    public java.util.List getComponents();
}
-keep class com.google.mlkit.common.internal.MlKitInitProvider { public <init>(); }
-keep class com.google.mlkit.common.internal.MlKitComponentDiscoveryService { public <init>(); }
-keep class com.google.mlkit.vision.barcode.internal.** { *; }
