<?php

namespace App\Libraries;

/**
 * SourceEncrypt v4 � Proteksi source code PHP dengan C extension loader.
 *
 * Mode:
 * 1. NATIVE (.ptsp) � file binary, di-decode oleh ptsp_loader.so (C extension)
 *    Source TIDAK PERNAH muncul sebagai string PHP � langsung jadi opcode
 * 2. FALLBACK (.php) � jika extension belum terinstall, pakai eval loader (v3)
 *
 * Format file .ptsp (binary):
 *   [8 bytes]  Signature: \x89PTX\r\n\x1a\n
 *   [16 bytes] Salt (PBKDF2)
 *   [16 bytes] IV (AES-256-CBC)
 *   [N bytes]  Encrypted(gzdeflate(sha256_hash|source_code))
 *
 * Build:
 *   php spark code:build --key="passphrase" --mode=native
 *   php spark code:build --key="passphrase" --mode=fallback
 */
class SourceEncrypt
{
    private const METHOD = 'AES-256-CBC';
    private const PBKDF2_ITERATIONS = 10000;
    private const SIGNATURE = "\x89PTX\r\n\x1a\n";

    /**
     * File yang TIDAK boleh di-encrypt (diperlukan untuk boot).
     * File-file ini akan di-OBFUSCATE saja (hapus komentar + whitespace).
     */
    private const BOOT_FILES = [
        // 'Config/Paths.php', 'Config/Constants.php', 'Config/Autoload.php',
        // 'Config/Services.php', 'Config/App.php', 'Config/Database.php',
        // 'Config/Encryption.php', 'Config/Filters.php', 'Config/Routes.php',
        // 'Config/Security.php', 'Config/Email.php',
        'Config/Boot/development.php', 'Config/Boot/production.php', 'Config/Boot/testing.php',
        // 'Libraries/EnvCrypt.php', 'Libraries/DataEncrypt.php', 'Libraries/SourceEncrypt.php',
        // 'Libraries/RequestContext.php',
        // 'Models/Traits/EncryptableFields.php',
        'Controllers/BaseController.php',
    ];

    /**
     * Cek apakah file termasuk boot file (tidak boleh di-encrypt)
     */
    public static function isBootFile(string $relativePath): bool
    {
        $normalized = str_replace('\\', '/', $relativePath);
        foreach (self::BOOT_FILES as $boot) {
            if (str_ends_with($normalized, $boot)) return true;
        }
        return false;
    }

    /**
     * Obfuscate PHP: hapus komentar + compress whitespace.
     * File tetap bisa jalan tapi sulit dibaca.
     */
    public static function obfuscatePhp(string $source): string
    {
        // Strip comments
        $tokens = token_get_all($source);
        $result = '';
        foreach ($tokens as $token) {
            if (is_array($token)) {
                if (in_array($token[0], [T_COMMENT, T_DOC_COMMENT])) {
                    $result .= ' ';
                    continue;
                }
                $result .= $token[1];
            } else {
                $result .= $token;
            }
        }

        // Compress multiple whitespace/newlines
        $result = preg_replace('/[ \t]+/', ' ', $result);
        $result = preg_replace('/\n\s*\n+/', "\n", $result);

        return trim($result) . "\n";
    }

    private static function deriveKey(string $passphrase, string $salt): string
    {
        return hash_pbkdf2('sha256', $passphrase, $salt, self::PBKDF2_ITERATIONS, 32, true);
    }

    private static function randVar(): string
    {
        return '$' . '_' . bin2hex(random_bytes(rand(3,5)));
    }

    private static function encodeString(string $str): string
    {
        $codes = [];
        for ($i = 0; $i < strlen($str); $i++) { $codes[] = ord($str[$i]); }
        return 'implode("",array_map("chr",[' . implode(',', $codes) . ']))';
    }

    private static function deadCode(): string
    {
        $p = [
            "if(PHP_INT_SIZE<1){exit;}",
            "if(strlen('')>0){return;}",
            "if(false){echo 0;}",
            "if(PHP_MAJOR_VERSION<3){die;}",
            "if(PHP_INT_MAX<1){exit;}",
            "if(defined('PTSP_DBG_'.(string)__LINE__)){exit;}",
            "if(count([])>0){return;}",
            "if(is_null(1)){die;}",
        ];
        return $p[array_rand($p)];
    }

    // -------------------------------------
    //  NATIVE MODE (.ptsp binary for C ext)
    // -------------------------------------

    /**
     * Encrypt ke format binary .ptsp (untuk C extension loader)
     */
    public static function encryptNative(string $sourceCode, string $passphrase): string
    {
        $salt = random_bytes(16);
        $key = self::deriveKey($passphrase, $salt);
        $iv = random_bytes(16);

        $code = preg_replace('/^<\?php\s*/i', '', $sourceCode);
        $code = preg_replace('/^\s*<\?\s*/i', '', $code);

        $hash = hash('sha256', $code);
        $withHash = $hash . '|' . $code;
        $compressed = gzdeflate($withHash, 9);

        $encrypted = openssl_encrypt($compressed, self::METHOD, $key, OPENSSL_RAW_DATA, $iv);
        if ($encrypted === false) throw new \RuntimeException('Enkripsi gagal');

        // Binary format: signature + salt + iv + encrypted
        return self::SIGNATURE . $salt . $iv . $encrypted;
    }

    // -------------------------------------
    //  FALLBACK MODE (.php eval loader)
    // -------------------------------------

    /**
     * Encrypt ke PHP eval loader (tanpa C extension)
     */
    public static function encryptFallback(string $sourceCode, string $passphrase, array $options = []): string
    {
        $salt = random_bytes(16);
        $key = self::deriveKey($passphrase, $salt);
        $iv = random_bytes(16);

        $code = preg_replace('/^<\?php\s*/i', '', $sourceCode);
        $code = preg_replace('/^\s*<\?\s*/i', '', $code);

        $hash = hash('sha256', $code);
        $withHash = $hash . '|' . $code;
        $compressed = gzdeflate($withHash, 9);

        $encrypted = openssl_encrypt($compressed, self::METHOD, $key, OPENSSL_RAW_DATA, $iv);
        if ($encrypted === false) throw new \RuntimeException('Enkripsi gagal');

        $packed = self::SIGNATURE . $salt . $iv . $encrypted;
        $payload = base64_encode($packed);

        // XOR key split 4 chunks
        $keyHex = bin2hex($key);
        $chunks = []; $masks = [];
        for ($c = 0; $c < 4; $c++) {
            $part = substr($keyHex, $c * 16, 16);
            $mask = bin2hex(random_bytes(8));
            $xored = '';
            for ($i = 0; $i < strlen($part); $i++) {
                $xored .= dechex(hexdec($part[$i]) ^ hexdec($mask[$i % strlen($mask)]));
            }
            $chunks[] = $xored;
            $masks[] = $mask;
        }

        $v = [];
        for ($i = 0; $i < 20; $i++) $v[] = self::randVar();

        $L = "<?php\n/* " . base64_encode(random_bytes(rand(15,25))) . " */\n";
        $L .= self::deadCode() . "\n(function(){\n";
        $L .= "if(extension_loaded(" . self::encodeString('xdebug') . ")){http_response_code(403);exit;}\n";
        $L .= "if(extension_loaded(" . self::encodeString('phpdbg') . ")){http_response_code(403);exit;}\n";
        $L .= "if(extension_loaded(" . self::encodeString('blackfire') . ")){http_response_code(403);exit;}\n";
        $L .= "if(extension_loaded(" . self::encodeString('tideways') . ")){http_response_code(403);exit;}\n";
        $L .= "if(extension_loaded(" . self::encodeString('vld') . ")){http_response_code(403);exit;}\n";
        $L .= "if(getenv(" . self::encodeString('XDEBUG_SESSION') . ")||getenv(" . self::encodeString('XDEBUG_CONFIG') . ")||getenv(" . self::encodeString('XDEBUG_MODE') . ")){http_response_code(403);exit;}\n";
        $L .= "if(getenv(" . self::encodeString('PHP_IDE_CONFIG') . ")||getenv(" . self::encodeString('BLACKFIRE_AGENT_SOCKET') . ")){http_response_code(403);exit;}\n";
        $L .= self::deadCode() . "\n";

        // Expiry
        if (!empty($options['expiryDate'])) {
            $L .= "if(time()>" . strtotime($options['expiryDate']) . "){http_response_code(403);exit;}\n";
        }
        // Domain lock
        if (!empty($options['allowedDomains'])) {
            $L .= $v[15]."=explode(',',".self::encodeString(implode(',',$options['allowedDomains'])).");\n";
            $L .= $v[16]."=$"."_SERVER['HTTP_HOST']??($"."_SERVER['SERVER_NAME']??'');\n";
            $L .= "if(!in_array(".$v[16].",".$v[15].")){http_response_code(403);exit;}\n";
        }
        // IP lock
        if (!empty($options['allowedIps'])) {
            $L .= $v[17]."=explode(',',".self::encodeString(implode(',',$options['allowedIps'])).");\n";
            $L .= $v[18]."=$"."_SERVER['SERVER_ADDR']??'';\n";
            $L .= "if(!in_array(".$v[18].",".$v[17].")){http_response_code(403);exit;}\n";
        }

        $L .= self::deadCode() . "\n";

        // Reconstruct key
        $L .= $v[0]."='';\n";
        for ($c = 0; $c < 4; $c++) {
            $L .= $v[1]."='".$chunks[$c]."';\n";
            $L .= $v[2]."='".$masks[$c]."';\n";
            $L .= "for(".$v[3]."=0;".$v[3]."<strlen(".$v[1].");".$v[3]."++)".$v[0].".=dechex(hexdec(".$v[1]."[".$v[3]."])^hexdec(".$v[2]."[".$v[3]."%strlen(".$v[2].")]));\n";
        }
        $L .= $v[5]."=hex2bin(".$v[0].");\n";
        $L .= $v[6]."=base64_decode('".$payload."');\n";

        $sigHex = bin2hex(self::SIGNATURE);
        $L .= "if(substr(".$v[6].",0,8)!==hex2bin('".$sigHex."')){http_response_code(500);exit;}\n";
        $L .= $v[8]."=substr(".$v[6].",24,16);\n";
        $L .= $v[9]."=substr(".$v[6].",40);\n";
        $L .= $v[10]."=openssl_decrypt(".$v[9].",".self::encodeString(self::METHOD).",".$v[5].",OPENSSL_RAW_DATA,".$v[8].");\n";
        $L .= "if(".$v[10]."===false){http_response_code(500);exit;}\n";
        $L .= $v[11]."=@gzinflate(".$v[10].");\n";
        $L .= "if(".$v[11]."===false){http_response_code(500);exit;}\n";
        $L .= $v[12]."=strpos(".$v[11].",'|');\n";
        $L .= "if(".$v[12]."===false){http_response_code(500);exit;}\n";
        $L .= "if(hash(".self::encodeString('sha256').",substr(".$v[11].",".$v[12]."+1))!==substr(".$v[11].",0,".$v[12].")){http_response_code(500);exit;}\n";
        $L .= self::deadCode() . "\n";
        // Anti-eval replacement: verify eval function exists and is native
        $L .= $v[13]."='ev'.'al';\n";
        $L .= "if(!function_exists(".$v[13].")){http_response_code(500);exit;}\n";
        // Stacktrace check: verify call depth is sane (not called from debug wrapper)
        $L .= "if(count(debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS))>5){http_response_code(403);exit;}\n";
        $L .= self::deadCode() . "\n";
        $L .= $v[13]."(substr(".$v[11].",".$v[12]."+1));\n";
        $L .= "})();\n";

        return $L;
    }

    // -------------------------------------
    //  DECRYPT (untuk recovery)
    // -------------------------------------

    public static function decryptCode(string $content, string $passphrase): string
    {
        // Detect format: binary (.ptsp) atau PHP loader (.php)
        if (str_starts_with($content, self::SIGNATURE)) {
            return self::decryptNative($content, $passphrase);
        }
        return self::decryptFallback($content, $passphrase);
    }

    private static function decryptNative(string $binary, string $passphrase): string
    {
        if (strlen($binary) < 41) throw new \RuntimeException('File terlalu kecil');
        $salt = substr($binary, 8, 16);
        $iv = substr($binary, 24, 16);
        $encrypted = substr($binary, 40);
        $key = self::deriveKey($passphrase, $salt);

        $compressed = openssl_decrypt($encrypted, self::METHOD, $key, OPENSSL_RAW_DATA, $iv);
        if ($compressed === false) throw new \RuntimeException('Dekripsi gagal');

        $withHash = gzinflate($compressed);
        if ($withHash === false) throw new \RuntimeException('Dekompresi gagal');

        $sep = strpos($withHash, '|');
        if ($sep === false) throw new \RuntimeException('Hash invalid');
        $source = substr($withHash, $sep + 1);
        if (hash('sha256', $source) !== substr($withHash, 0, $sep)) throw new \RuntimeException('Integrity gagal');

        return "<?php\n" . $source;
    }

    private static function decryptFallback(string $content, string $passphrase): string
    {
        if (!preg_match("/base64_decode\('([^']+)'\)/", $content, $m)) throw new \RuntimeException('Format invalid');
        return self::decryptNative(base64_decode($m[1]), $passphrase);
    }

    public static function isEncrypted(string $content): bool
    {
        return str_starts_with($content, self::SIGNATURE) || (str_contains($content, 'gzinflate') && str_contains($content, 'openssl_decrypt'));
    }

    // -------------------------------------
    //  DIRECTORY ENCRYPT
    // -------------------------------------

    public static function encryptDirectory(string $srcDir, string $dstDir, string $passphrase, string $mode = 'fallback', array $options = [], array &$stats = []): void
    {
        $stats += ['encrypted' => 0, 'skipped' => 0, 'copied' => 0, 'errors' => []];
        if (!is_dir($dstDir)) mkdir($dstDir, 0755, true);

        $skipDirs = ['vendor', '.git', 'writable', 'build', 'tests', 'public', '.agents', '.codex'];

        foreach (new \DirectoryIterator($srcDir) as $item) {
            if ($item->isDot()) continue;
            $src = $item->getPathname();
            $dst = $dstDir . DIRECTORY_SEPARATOR . $item->getFilename();

            if ($item->isDir()) {
                if (in_array($item->getFilename(), $skipDirs, true)) continue;
                self::encryptDirectory($src, $dst, $passphrase, $mode, $options, $stats);
                continue;
            }

            if ($item->getExtension() !== 'php') {
                copy($src, $dst);
                $stats['copied']++;
                continue;
            }

            try {
                $source = file_get_contents($src);
                if (self::isEncrypted($source) || strlen(trim($source)) < 20) {
                    copy($src, $dst);
                    $stats['skipped']++;
                    continue;
                }

                // Boot files: obfuscate only (tidak encrypt, tapi strip comments)
                if (self::isBootFile($src)) {
                    $obfuscated = self::obfuscatePhp($source);
                    file_put_contents($dst, $obfuscated);
                    $stats['copied']++;
                    continue;
                }

                if ($mode === 'native') {
                    $encrypted = self::encryptNative($source, $passphrase);
                    file_put_contents($dst, $encrypted);
                } else {
                    $encrypted = self::encryptFallback($source, $passphrase, $options);
                    file_put_contents($dst, $encrypted);
                }
                $stats['encrypted']++;
            } catch (\Throwable $e) {
                $stats['errors'][] = $src . ': ' . $e->getMessage();
                copy($src, $dst);
            }
        }
    }
}