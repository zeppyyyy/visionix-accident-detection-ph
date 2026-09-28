import unittest

from app.services.rtsp_paths import (
    BRAND_ORDER, brand_from_server_header, brand_paths, candidate_paths, upgrade_to_main,
)


class UpgradeTests(unittest.TestCase):
    def test_hikvision_sub_to_main(self):
        self.assertEqual(upgrade_to_main("/Streaming/Channels/102"), ("/Streaming/Channels/101", True))
        self.assertEqual(upgrade_to_main("/Streaming/Channels/202"), ("/Streaming/Channels/201", True))
        self.assertEqual(upgrade_to_main("/Streaming/Channels/1002"), ("/Streaming/Channels/1001", True))

    def test_hikvision_main_unchanged(self):
        self.assertEqual(upgrade_to_main("/Streaming/Channels/101"), ("/Streaming/Channels/101", False))

    def test_hikvision_h264_sub(self):
        self.assertEqual(upgrade_to_main("/h264/ch1/sub/av_stream"), ("/h264/ch1/main/av_stream", True))

    def test_dahua_subtype(self):
        self.assertEqual(
            upgrade_to_main("/cam/realmonitor?channel=1&subtype=1"),
            ("/cam/realmonitor?channel=1&subtype=0", True),
        )

    def test_reolink(self):
        self.assertEqual(upgrade_to_main("/h264Preview_01_sub"), ("/h264Preview_01_main", True))
        self.assertEqual(upgrade_to_main("/Preview_02_sub"), ("/Preview_02_main", True))

    def test_tapo(self):
        self.assertEqual(upgrade_to_main("/stream2"), ("/stream1", True))

    def test_uniview(self):
        self.assertEqual(upgrade_to_main("/media/video2"), ("/media/video1", True))
        self.assertEqual(upgrade_to_main("/unicast/c1/s1/live"), ("/unicast/c1/s0/live", True))

    def test_foscam(self):
        self.assertEqual(upgrade_to_main("/videoSub"), ("/videoMain", True))

    def test_unknown_path_untouched(self):
        self.assertEqual(upgrade_to_main("/something/else"), ("/something/else", False))


class HeaderTests(unittest.TestCase):
    def test_known(self):
        self.assertEqual(brand_from_server_header("Hikvision-Webs"), "hikvision")
        self.assertEqual(brand_from_server_header("Dahua Rtsp Server 2.0"), "dahua")
        self.assertEqual(brand_from_server_header("Reolink RTSP"), "reolink")

    def test_unknown(self):
        self.assertIsNone(brand_from_server_header("Fake RTSP Server"))
        self.assertIsNone(brand_from_server_header(""))


class CandidateTests(unittest.TestCase):
    def test_auto_order_starts_with_hikvision_and_has_no_duplicates(self):
        c = candidate_paths("auto")
        self.assertEqual(c[0], "/Streaming/Channels/101")
        self.assertEqual(len(c), len(set(c)))
        self.assertIn("/cam/realmonitor?channel=1&subtype=0", c)
        self.assertIn("/stream1", c)

    def test_server_hint_moves_brand_first(self):
        c = candidate_paths("auto", server_hint="dahua")
        self.assertEqual(c[0], "/cam/realmonitor?channel=1&subtype=0")

    def test_specific_brand_first_then_generic_fallbacks(self):
        c = candidate_paths("reolink")
        self.assertEqual(c[:2], ["/h264Preview_01_main", "/Preview_01_main"])
        self.assertIn("/stream1", c)

    def test_channel_substitution(self):
        self.assertEqual(brand_paths("hikvision", 3)[0], "/Streaming/Channels/301")
        self.assertEqual(brand_paths("dahua", 2)[0], "/cam/realmonitor?channel=2&subtype=0")
        self.assertEqual(brand_paths("reolink", 2)[0], "/h264Preview_02_main")

    def test_unknown_brand_treated_as_auto(self):
        self.assertEqual(candidate_paths("other"), candidate_paths("auto"))
        self.assertEqual(candidate_paths("nonsense"), candidate_paths("auto"))

    def test_user_path_sub_upgrade_lists_main_then_original(self):
        self.assertEqual(candidate_paths("auto", user_path="/Streaming/Channels/102"),
                         ["/Streaming/Channels/101", "/Streaming/Channels/102"])

    def test_user_path_main_only(self):
        self.assertEqual(candidate_paths("auto", user_path="/live"), ["/live"])

    def test_user_path_is_normalized(self):
        self.assertEqual(candidate_paths("auto", user_path="live//ch1"), ["/live/ch1"])

    def test_brand_order_constant(self):
        self.assertEqual(BRAND_ORDER[0], "hikvision")
        self.assertEqual(BRAND_ORDER[-1], "generic")


if __name__ == "__main__":
    unittest.main()
