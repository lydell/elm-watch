module Main exposing (main)

import Assets
import Html exposing (Html)
import Html.Attributes as Attr


main : Html msg
main =
    Html.main_ []
        [ Html.img [ Attr.src Assets.circle, Attr.alt "Circle", Attr.width 100 ] []
        , Html.img [ Attr.src Assets.iconsHeart, Attr.alt "Heart", Attr.width 60 ] []
        , Html.img [ Attr.src Assets.iconsStarFilled, Attr.alt "Star", Attr.width 24 ] []
        ]
