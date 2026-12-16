"use client";
import { useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/router";
import Image from "next/image";
import { Poppins } from "next/font/google";
import { useGoogleLogin, TokenResponse } from "@react-oauth/google";
import { Button, useToast } from "@chakra-ui/react";
import { useLogin, useFacebook } from "react-facebook";
import type { IconType } from "react-icons";
import {
  TbBrandFacebook,
  TbBrandGoogle,
  TbCat,
  TbDog,
  TbMountain,
  TbSnowflake,
  TbTrees,
} from "react-icons/tb";

import { AuthContext } from "@context/AuthContext";
import { UserInfoContext } from "@context/googleUserInfo";
import { FacebookUser } from "@/types/FacebookUser";
import { Post } from "@/types/Post";
import { getPostsByTag } from "@api/post";
import Heading from "@components/heading";
import Text from "@components/text";
import SwitchTheme from "@components/switchTheme";
import LumaLogo from "@components/lumaLogo";

import styles from "./style.module.css";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

interface MosaicTile {
  id: string;
  span: number;
  bg: string;
  color?: string;
  isStat?: boolean;
  Icon?: IconType;
}

const MOSAIC_TILES: MosaicTile[] = [
  { id: "dog", span: 3, bg: "#5B4636", color: "#E8D9C8", Icon: TbDog },
  { id: "mountain", span: 2, bg: "#2F3B4C", color: "#C9D6E6", Icon: TbMountain },
  { id: "cat", span: 2, bg: "#3B4A3F", color: "#CFE0D2", Icon: TbCat },
  { id: "stat", span: 3, bg: "#FF5A4E", color: "#1A0503", isStat: true },
  { id: "trees", span: 2, bg: "#4F5A44", color: "#DCE5CF", Icon: TbTrees },
  { id: "snowflake", span: 2, bg: "#3E3A4F", color: "#D4D0E8", Icon: TbSnowflake },
  { id: "accent", span: 1, bg: "#57423F" },
];

function Login() {
  const router = useRouter();
  const { refreshAuthContext, logout } = useContext(AuthContext);
  const { setUser } = useContext(UserInfoContext);
  const [mosaicPosts, setMosaicPosts] = useState<Post[]>([]);

  const { init } = useFacebook();
  const toast = useToast();

  useEffect(() => {
    let cancelled = false;

    getPostsByTag({ tagId: "nature", limit: 7, page: 0 })
      .then(({ data }) => {
        if (!cancelled) setMosaicPosts(data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const onSuccess = useCallback(
    (response: TokenResponse) => {
      localStorage.setItem("token", response.access_token);
      localStorage.setItem("login", "google");

      refreshAuthContext();
      if (router.pathname !== "/") {
        router.replace("/");
      }
    },
    [refreshAuthContext, router]
  );

  const onError = useCallback(
    (error: unknown) => {
      console.error(JSON.stringify(error));

      refreshAuthContext();
    },
    [refreshAuthContext]
  );

  const googleLogin = useGoogleLogin({ onSuccess, onError });
  const { login: facebookLogin } = useLogin();

  const onGoogleLogin = useCallback(() => googleLogin(), [googleLogin]);
  const onFacebookLogin = useCallback(async () => {
    try {
      const response = await facebookLogin({ scope: "email" });

      localStorage.setItem("token", response.authResponse.accessToken);
      localStorage.setItem("login", "facebook");

      const api = await init();
      if (!api) {
        toast({
          title: "sign in failed",
          description:
            "could not connect with facebook, please try again later",
          status: "error",
          duration: 9000,
          isClosable: true,
        });

        logout();

        return;
      }

      const profile = await api.getProfile({
        fields: [
          "id",
          "first_name",
          "last_name",
          "middle_name",
          "name",
          "name_format",
          "picture",
          "short_name",
          "email",
        ],
      });

      profile && setUser(profile as FacebookUser);

      refreshAuthContext();
      if (router.pathname !== "/") {
        router.replace("/");
      }
    } catch (e) {
      toast({
        title: "sign in failed",
        description: "could not connect with facebook, please try again later",
        status: "error",
        duration: 9000,
        isClosable: true,
      });

      logout();
    }
  }, [facebookLogin, refreshAuthContext, init, setUser, toast, logout, router]);

  return (
    <main className={`${styles.page} ${poppins.className}`}>
      <section className={styles.card} aria-label="Inicio de sesión">
        <div className={styles.mosaic} aria-label="Galería de la comunidad">
          {MOSAIC_TILES.map((tile, index) => {
            const post = !tile.isStat ? mosaicPosts[index] : undefined;
            return (
              <div
                key={tile.id}
                className={
                  tile.isStat ? `${styles.tile} ${styles.statTile}` : styles.tile
                }
                style={{
                  gridRow: `span ${tile.span}`,
                  backgroundColor: tile.bg,
                  color: tile.color,
                }}
              >
                {tile.isStat ? (
                  <>
                    <span className={styles.statValue}>12k</span>
                    <span className={styles.statLabel}>fotos esta semana</span>
                  </>
                ) : post?.image ? (
                  <Image
                    src={post.image}
                    alt={post.text || "Foto de la comunidad"}
                    fill
                    sizes="(max-width: 768px) 33vw, 20vw"
                    className={styles.tileImage}
                  />
                ) : tile.Icon ? (
                  <tile.Icon size={26} aria-hidden="true" />
                ) : null}
              </div>
            );
          })}
        </div>

        <div className={styles.panel}>
          <header className={styles.topBar}>
            <div className={styles.brand}>
              <LumaLogo size={28} showWordmark />
            </div>

            <SwitchTheme />
          </header>

          <div className={styles.hero}>
            <Heading
              as="h1"
              className={styles.headline}
              style={{ fontFamily: "inherit", color: "inherit" }}
            >
              Mira.
              <br />
              Comparte.
              <br />
              <span className={styles.headlineAccent}>Conecta.</span>
            </Heading>

            <Text
              className={styles.description}
              style={{ fontFamily: "inherit", color: "var(--login-muted)" }}
            >
              Una red hecha de fotos y de las personas detrás de ellas.
            </Text>

            <div className={styles.actions}>
              <Button
                type="button"
                onClick={onGoogleLogin}
                aria-label="Continuar con Google"
                leftIcon={<TbBrandGoogle size={18} aria-hidden="true" />}
                rounded="full"
                h="46px"
                w="min(100%, 340px)"
                bg="var(--login-btn-primary-bg)"
                color="var(--login-btn-primary-fg)"
                fontWeight={500}
                fontSize="14px"
                fontFamily="inherit"
                _hover={{ bg: "var(--login-btn-primary-hover)" }}
                _active={{ bg: "var(--login-btn-primary-active)" }}
              >
                Continuar con Google
              </Button>

              <Button
                type="button"
                onClick={onFacebookLogin}
                aria-label="Continuar con Facebook"
                leftIcon={<TbBrandFacebook size={18} aria-hidden="true" />}
                variant="outline"
                rounded="full"
                h="46px"
                w="min(100%, 340px)"
                bg="transparent"
                color="var(--login-fg)"
                borderColor="var(--login-btn-outline-border)"
                fontWeight={400}
                fontSize="14px"
                fontFamily="inherit"
                _hover={{
                  bg: "var(--login-btn-outline-hover-bg)",
                  borderColor: "var(--login-btn-outline-hover-border)",
                }}
                _active={{ bg: "var(--login-btn-outline-hover-bg)" }}
              >
                Continuar con Facebook
              </Button>
            </div>

            <Text
              className={styles.legal}
              style={{ fontFamily: "inherit", color: "var(--login-subtle)" }}
            >
              Al continuar aceptas los términos y la privacidad.
            </Text>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Login;
