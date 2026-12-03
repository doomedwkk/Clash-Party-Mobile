import java.net.URI
import java.security.MessageDigest
import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins { id("com.android.library"); id("org.jetbrains.kotlin.android") }

val mihomoVersion = "0.3.14"
val mihomoAar = layout.buildDirectory.file("libs/libmihomo-android-v${mihomoVersion}.aar")
val mihomoSha256 = "7c3a68a4ef9afcb5018e167dc70fba7485652d0a0e29ba006703cf00fed9e230"
val projectClashCompileAar = layout.buildDirectory.file("libs/clash-core.aar")

val downloadMihomoAar = tasks.register("downloadMihomoAar") {
    outputs.file(mihomoAar)
    outputs.upToDateWhen { false }
    doLast {
        val target = mihomoAar.get().asFile
        fun sha256(file: java.io.File): String =
            MessageDigest.getInstance("SHA-256").digest(file.readBytes())
                .joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }

        if (!target.exists() || sha256(target) != mihomoSha256) {
            target.parentFile.mkdirs()
            val url = URI("https://github.com/oviron/libmihomo-android/releases/download/v${mihomoVersion}/libmihomo-android-v${mihomoVersion}.aar").toURL()
            url.openStream().use { input ->
                target.outputStream().use { output -> input.copyTo(output) }
            }
        }
        val actual = sha256(target)
        check(actual == mihomoSha256) {
            "libmihomo-android v${mihomoVersion} SHA-256 mismatch: expected $mihomoSha256, got $actual"
        }
    }
}

android {
    namespace = "org.doomedwkk.clashpartymobile.clashcore"
    compileSdk = 36
    defaultConfig { minSdk = 24; consumerProguardFiles("consumer-rules.pro") }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_1_8; targetCompatibility = JavaVersion.VERSION_1_8 }
}
kotlin { compilerOptions { jvmTarget = JvmTarget.JVM_1_8 } }
dependencies {
    implementation("androidx.core:core-ktx:1.9.0")
    implementation("androidx.activity:activity:1.9.3")
    implementation(project(":tauri-android"))
    implementation(files(mihomoAar).builtBy(downloadMihomoAar))
    // Compile-only: the current APK still packages the legacy core. The ProjectClash
    // adapter is an isolated migration spike and must not add a second gomobile runtime.
    compileOnly(files(projectClashCompileAar))
}
