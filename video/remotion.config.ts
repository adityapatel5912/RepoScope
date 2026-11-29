import { Config } from "@remotion/cli/config";

Config.setVideoImageFormat("png");
Config.setChromiumOpenGlRenderer("angle");
Config.setConcurrency(3);
Config.setCodec("h264");
Config.setCrf(16);
Config.setPixelFormat("yuv420p");
Config.setOverwriteOutput(true);
