import java.net.URI

plugins {
    id("com.android.application")
}

// The app opens the hosted FocusLab site in a Trusted Web Activity.
// Set the address with -PfocuslabUrl=... or the FOCUSLAB_APP_URL environment variable.
val appUrl: String = (findProperty("focuslabUrl") as String?)
    ?: System.getenv("FOCUSLAB_APP_URL")?.takeIf { it.isNotBlank() }
    ?: "https://focuslab.example.com"
val appUri: URI = URI(appUrl)
require(appUri.scheme == "https" && !appUri.host.isNullOrBlank()) {
    "FocusLab app URL must be an https address, got: $appUrl"
}
val appHost: String = appUri.host
val appOrigin = "https://$appHost"

val appVersionName: String = (findProperty("versionName") as String?) ?: "0.1.0"
val appVersionCode: Int = ((findProperty("versionCode") as String?) ?: "1").toInt()

val keystorePath: String? = System.getenv("FOCUSLAB_KEYSTORE_PATH")?.takeIf { it.isNotBlank() }

android {
    namespace = "io.github.ckshawn.focuslab"
    compileSdk = 35

    defaultConfig {
        applicationId = "io.github.ckshawn.focuslab"
        minSdk = 26
        targetSdk = 35
        versionCode = appVersionCode
        versionName = appVersionName

        manifestPlaceholders["hostName"] = appHost
        resValue("string", "launchUrl", appUrl)
        resValue(
            "string",
            "asset_statements",
            "[{\\\"relation\\\": [\\\"delegate_permission/common.handle_all_urls\\\"], " +
                "\\\"target\\\": {\\\"namespace\\\": \\\"web\\\", \\\"site\\\": \\\"$appOrigin\\\"}}]",
        )
    }

    signingConfigs {
        if (keystorePath != null) {
            create("release") {
                storeFile = file(keystorePath)
                storePassword = System.getenv("FOCUSLAB_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("FOCUSLAB_KEY_ALIAS")
                keyPassword = System.getenv("FOCUSLAB_KEY_PASSWORD")
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            if (keystorePath != null) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    buildFeatures {
        resValues = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0")
}
