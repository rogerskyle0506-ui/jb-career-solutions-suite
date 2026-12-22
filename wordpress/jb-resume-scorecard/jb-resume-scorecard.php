<?php
/**
 * Plugin Name: JB Career Solutions — Free Canadian Résumé Scorecard
 * Plugin URI:  https://jbcareersolutions.com
 * Description: Browser-first, privacy-safe 100-point Canadian Résumé Scorecard with separate job-posting alignment, branded PDF report export, and optional opt-in Coach Intelligence Brief email handoff to Jermaine. Embed anywhere using [jb_resume_scorecard].
 * Version:     1.3.0
 * Author:      Rabbit Productions for JB Career Solutions
 * Text Domain: jb-resume-scorecard
 *
 * @file    wordpress/jb-resume-scorecard/jb-resume-scorecard.php
 * @purpose Mounts [jb_resume_scorecard] and provides a secure, zero-storage
 *          REST endpoint that emails the opted-in résumé + 25-point Coach Brief
 *          directly to jermaine@jbcareersolutions.com, then deletes any temp file.
 */

if (!defined('ABSPATH')) {
    exit;
}

define('JB_SCORECARD_VERSION', '1.3.0');
define('JB_SCORECARD_DIR', plugin_dir_path(__FILE__));
define('JB_SCORECARD_URL', plugin_dir_url(__FILE__));
define('JB_COACH_RECIPIENT_EMAIL', 'jermaine@jbcareersolutions.com');

function jb_scorecard_register_assets() {
    $styles = array(
        'jb-scorecard-tokens'     => 'web/styles/tokens.css',
        'jb-scorecard-layout'     => 'web/styles/layout.css',
        'jb-scorecard-components' => 'web/styles/components.css',
        'jb-scorecard-buttons'    => 'web/styles/buttons.css',
        'jb-scorecard-responsive' => 'web/styles/responsive.css',
    );

    $prev = array();
    foreach ($styles as $handle => $rel_path) {
        wp_register_style($handle, JB_SCORECARD_URL . $rel_path, $prev, JB_SCORECARD_VERSION);
        $prev = array($handle);
    }

    wp_register_script(
        'jb-scorecard-app',
        JB_SCORECARD_URL . 'web/scripts/app.js',
        array(),
        JB_SCORECARD_VERSION,
        true
    );

    wp_localize_script('jb-scorecard-app', 'JB_SCORECARD_WP', array(
        'handoffEndpoint' => esc_url_raw(rest_url('jb-scorecard/v1/send-to-coach')),
        'nonce'           => wp_create_nonce('wp_rest'),
    ));
}
add_action('wp_enqueue_scripts', 'jb_scorecard_register_assets');

function jb_scorecard_script_type_module($tag, $handle, $src) {
    if ('jb-scorecard-app' !== $handle) {
        return $tag;
    }
    return '<script type="module" src="' . esc_url($src) . '" id="jb-scorecard-app-js"></script>' . "\n";
}
add_filter('script_loader_tag', 'jb_scorecard_script_type_module', 10, 3);

function jb_scorecard_get_embedded_markup($apk_url = '') {
    $index_file = JB_SCORECARD_DIR . 'web/index.html';
    if (!file_exists($index_file)) {
        return '<div class="jb-scorecard-scope"><p><strong>JB Résumé Scorecard:</strong> Missing bundled web/index.html.</p></div>';
    }
    $html = file_get_contents($index_file);
    if (false !== $html && preg_match('/<main\b[^>]*>(.*?)<\/main>/is', $html, $matches)) {
        $inner = $matches[1];
        if (!empty($apk_url)) {
            $safe_url = esc_url($apk_url);
            $inner = str_replace(
                'https://jbcareersolutions.com/app/JB-Career-Solutions.apk',
                $safe_url,
                $inner
            );
        }
        return '<div class="jb-scorecard-scope jb-scorecard-embed">' . $inner . '</div>';
    }
    return '<div class="jb-scorecard-scope jb-scorecard-embed"><p>Unable to mount scorecard markup.</p></div>';
}

function jb_scorecard_shortcode($atts = array()) {
    $atts = shortcode_atts(
        array(
            'apk_url' => '',
        ),
        $atts,
        'jb_resume_scorecard'
    );

    wp_enqueue_style('jb-scorecard-tokens');
    wp_enqueue_style('jb-scorecard-layout');
    wp_enqueue_style('jb-scorecard-components');
    wp_enqueue_style('jb-scorecard-buttons');
    wp_enqueue_style('jb-scorecard-responsive');
    wp_enqueue_script('jb-scorecard-app');

    return jb_scorecard_get_embedded_markup($atts['apk_url']);
}
add_shortcode('jb_resume_scorecard', 'jb_scorecard_shortcode');

/**
 * Register opt-in Coach Handoff REST endpoint.
 * Zero permanent database storage: emails Jermaine directly and unlinks temp files.
 */
add_action('rest_api_init', function () {
    register_rest_route('jb-scorecard/v1', '/send-to-coach', array(
        'methods'             => 'POST',
        'permission_callback' => '__return_true',
        'callback'            => 'jb_scorecard_handle_coach_handoff',
    ));
});

function jb_scorecard_handle_coach_handoff(WP_REST_Request $request) {
    // Lightweight anti-spam throttle: max 5 handoff emails per IP per hour (zero DB tables)
    $ip_raw   = isset($_SERVER['REMOTE_ADDR']) ? sanitize_text_field(wp_unslash($_SERVER['REMOTE_ADDR'])) : 'unknown';
    $rate_key = 'jb_sc_rate_' . md5($ip_raw);
    $attempts = intval(get_transient($rate_key));
    if ($attempts >= 5) {
        return new WP_REST_Response(
            array('ok' => false, 'error' => 'Too many submissions in one hour. Please try again shortly or email jermaine@jbcareersolutions.com directly.'),
            429
        );
    }
    set_transient($rate_key, $attempts + 1, HOUR_IN_SECONDS);

    $consent = $request->get_param('consent');
    if ('true' !== $consent && true !== $consent && '1' !== $consent) {
        return new WP_REST_Response(array('ok' => false, 'error' => 'Explicit user consent is required.'), 400);
    }

    $client_name  = sanitize_text_field((string) $request->get_param('clientName'));
    $client_email = sanitize_email((string) $request->get_param('clientEmail'));
    $brief_json   = (string) $request->get_param('coachBriefJson');
    $brief        = json_decode($brief_json, true);

    if (!is_array($brief) || empty($brief['categories'])) {
        return new WP_REST_Response(array('ok' => false, 'error' => 'Invalid coach brief payload.'), 400);
    }

    // Build clean plain-text email body for Jermaine
    $lines = array();
    $lines[] = 'JB CAREER SOLUTIONS — PRIVATE COACH INTELLIGENCE BRIEF (25 CATEGORIES)';
    $lines[] = str_repeat('=', 70);
    $lines[] = 'Client Name:  ' . ($client_name ? $client_name : 'Not provided');
    $lines[] = 'Client Email: ' . ($client_email ? $client_email : 'Not provided');
    $lines[] = 'Career Stage: ' . sanitize_text_field((string) ($brief['careerStage'] ?? 'Unspecified'));
    $lines[] = 'Generated:    ' . gmdate('Y-m-d H:i:s') . ' UTC';
    $lines[] = '';

    foreach ($brief['categories'] as $cat) {
        $id   = intval($cat['id'] ?? 0);
        $name = sanitize_text_field((string) ($cat['name'] ?? ''));
        $val  = sanitize_text_field((string) ($cat['value'] ?? ''));
        $lines[] = sprintf('%02d. %s: %s', $id, $name, $val);
    }

    $lines[] = '';
    $lines[] = 'Note: Original résumé is attached if uploaded by the client. No file was stored in WordPress.';
    $body = implode("\n", $lines);

    // Handle optional uploaded résumé attachment securely (PDF/DOCX only, <= 5 MB)
    $attachments = array();
    $temp_path   = '';
    $files       = $request->get_file_params();

    if (!empty($files['resumeFile']['tmp_name']) && is_uploaded_file($files['resumeFile']['tmp_name'])) {
        $file = $files['resumeFile'];
        $ext  = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
        if (in_array($ext, array('pdf', 'docx'), true) && intval($file['size']) <= 5 * 1024 * 1024) {
            $safe_name = sanitize_file_name($file['name']);
            $temp_path = trailingslashit(sys_get_temp_dir()) . 'jb_' . wp_generate_password(12, false) . '_' . $safe_name;
            if (@move_uploaded_file($file['tmp_name'], $temp_path)) {
                $attachments[] = $temp_path;
            }
        }
    }

    $subject = sprintf(
        '[JB Scorecard Brief] %s — %s',
        $client_name ? $client_name : 'New Candidate',
        sanitize_text_field((string) ($brief['careerStage'] ?? 'Scorecard'))
    );

    $headers = array('Content-Type: text/plain; charset=UTF-8');
    if ($client_email) {
        $headers[] = 'Reply-To: ' . $client_email;
    }

    $sent = wp_mail(JB_COACH_RECIPIENT_EMAIL, $subject, $body, $headers, $attachments);

    // Immediately delete temporary file so nothing is stored on the server
    if ($temp_path && file_exists($temp_path)) {
        @unlink($temp_path);
    }

    if (!$sent) {
        return new WP_REST_Response(array('ok' => false, 'error' => 'Mail delivery failed on server.'), 500);
    }

    return new WP_REST_Response(array('ok' => true, 'message' => 'Coach brief sent to Jermaine.'), 200);
}
